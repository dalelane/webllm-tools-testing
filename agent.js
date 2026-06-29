import * as webllm from "https://esm.run/@mlc-ai/web-llm";
import { tools, executeTool } from "./tools.js";

// functionCallingModelIds are models specifically fine-tuned to output structured
// JSON tool calls. Other instruct models can accept tool definitions but WebLLM's
// internal parser always expects JSON when tools are present, so non-listed models
// throw a SyntaxError if they respond with plain text instead of a tool call.
export const availableModels = webllm.functionCallingModelIds;

// provides access to the language models
const engine = new webllm.MLCEngine();

// sets up the language model that the user has selected
export async function initializeEngine(modelId, onProgress) {
  engine.setInitProgressCallback((report) => {
    console.log("initialize", report.progress);
    onProgress(report.text);
  });
  // a low temperature value helps to reduce the chances of the model 
  //  hallucinating functions and/or parameters
  await engine.reload(modelId, { temperature: 0.2, top_p: 1 });
}


// if toolsEnabled is true, the model will virtually always use a tool
//  even if the user message does not naturally require it
// if toolsEnabled is false, the tools support will be disabled for
//  this request
export async function runAgenticLoop(initialMessages, toolsEnabled) {
  // copy the messages to avoid mutating the caller's array 
  const messages = [...initialMessages];
  const log = [];

  // Function-calling models used here are fine-tuned to always emit tool 
  // calls when tools are present — they never produce finish_reason "stop"
  // on their own. Without this cap the loop could run indefinitely.
  const MAX_ITERATIONS = 10;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    console.group(`[agentic loop] iteration ${i + 1}`);
    console.log("messages in:", [...messages]);

    // WebLLM mutates the messages array passed to it by prepending its own system
    // prompt (containing the tool definitions in Hermes format). We use copies
    // of messages here so that mutation doesn't affect the local array 
    const reply = await engine.chat.completions.create({
      messages: [...messages],

      // When tools are disabled, omitting the tools parameter entirely prevents
      // WebLLM from attempting to JSON-parse the model output as a tool call.
      // This allows plain instruct models to respond with normal text.
      ...(toolsEnabled ? { tools, tool_choice: "auto" } : {}),
    });

    const choice = reply.choices[0];
    log.push({ reply });

    console.log("finish_reason:", choice.finish_reason);

    if (choice.finish_reason !== "tool_calls") {
      // Normal text response — the model decided no tool was needed.
      // This only happens reliably when tools are disabled; function-calling
      // models essentially never produce "stop" when tools are present.
      console.log("final reply:", choice.message.content);
      console.groupEnd();
      messages.push({ role: "assistant", content: choice.message.content });
      return { log, finalMessage: choice.message.content, conversationHistory: messages };
    }

    // Defensive guard: finish_reason can be "tool_calls" but tool_calls itself
    // can be empty or missing if the model output was malformed. Without this
    // check we'd push an assistant message with no following tool result, making
    // the next engine call fail with "last message must be from user or tool".
    if (!choice.message.tool_calls?.length) {
      console.warn("finish_reason was tool_calls but tool_calls is empty — treating as stop");
      console.groupEnd();
      messages.push({ role: "assistant", content: choice.message.content ?? "" });
      return { log, finalMessage: choice.message.content ?? "", conversationHistory: messages };
    }

    // OpenAI API normally allows content to be null on tool-call messages, but
    // WebLLM requires a string. Coerce null → "" to avoid a validation error.
    messages.push({ ...choice.message, content: choice.message.content ?? "" });

    // Execute each tool and feed the results back as "tool" role messages so
    // the model has the context it needs on the next iteration.
    const toolResults = [];
    for (const toolCall of choice.message.tool_calls) {
      const result = executeTool(toolCall.function.name, toolCall.function.arguments);
      toolResults.push({ toolCall, result });
      console.log(`tool call: ${toolCall.function.name}(${toolCall.function.arguments}) => ${result}`);
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: result,
      });
    }
    log.push({ toolResults });
    console.groupEnd();

    // Don't wait for the model to produce "stop" (it won't) — instead exit
    //   as soon as all tool calls in this iteration returned useful results.
    // "Useful" means no error and no "not found" — those indicate the model still
    //   needs to self-correct and the loop should continue.
    // Tool result strings are surfaced directly as the final message; no extra
    //   LLM call is needed to summarise them because tools are required to return
    //   user-friendly text.
    const allSucceeded = toolResults.every(({ result }) =>
      !result.startsWith("Error:") && !result.includes("not found")
    );
    if (allSucceeded) {
      const finalMessage = toolResults.map(({ result }) => result).join("\n");
      messages.push({ role: "assistant", content: finalMessage });
      return { log, finalMessage, conversationHistory: messages };
    }
  }

  return { log, finalMessage: "Max iterations reached", conversationHistory: messages };
}
