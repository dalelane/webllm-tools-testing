let locationX = 0;
let locationY = 0;

const toolHandlers = {
  move_up: {
    schema: {
      type: "function",
      function: {
        name: "move_up",
        description: "Moves the sprite up by the specified number of pixels.",
        parameters: {
          type: "object",
          properties: {
            distance: { type: "number", description: "The number of pixels to move the sprite up by" },
          },
          required: ["distance"],
        },
      },
    },
    execute({ distance }) {
      if (distance === undefined) return `Error: missing required parameter "distance".`;
      locationY += Number(distance);
      return "The sprite has moved up.";
    },
  },

  move_down: {
    schema: {
      type: "function",
      function: {
        name: "move_down",
        description: "Moves the sprite down by the specified number of pixels.",
        parameters: {
          type: "object",
          properties: {
            distance: { type: "number", description: "The number of pixels to move the sprite down by" },
          },
          required: ["distance"],
        },
      },
    },
    execute({ distance }) {
      if (distance === undefined) return `Error: missing required parameter "distance".`;
      locationY -= Number(distance);
      return "The sprite has moved down.";
    },
  },

  move_left: {
    schema: {
      type: "function",
      function: {
        name: "move_left",
        description: "Moves the sprite to the left by the specified number of pixels.",
        parameters: {
          type: "object",
          properties: {
            distance: { type: "number", description: "The number of pixels to move the sprite to the left by" },
          },
          required: ["distance"],
        },
      },
    },
    execute({ distance }) {
      if (distance === undefined) return `Error: missing required parameter "distance".`;
      locationX -= Number(distance);
      return "The sprite has moved left.";
    },
  },

  move_right: {
    schema: {
      type: "function",
      function: {
        name: "move_right",
        description: "Moves the sprite to the right by the specified number of pixels.",
        parameters: {
          type: "object",
          properties: {
            distance: { type: "number", description: "The number of pixels to move the sprite to the right by" },
          },
          required: ["distance"],
        },
      },
    },
    execute({ distance }) {
      if (distance === undefined) return `Error: missing required parameter "distance".`;
      locationX += Number(distance);
      return "The sprite has moved right.";
    },
  },

  get_coordinates: {
    schema: {
      type: "function",
      function: {
        name: "get_coordinates",
        description: "Returns the current coordinates of the sprite.",
        parameters: { type: "object", properties: {}, required: [] },
      },
    },
    execute() {
      return `The sprite is currently at coordinates (${locationX}, ${locationY}).`;
    },
  }
};

export const tools = Object.values(toolHandlers).map(h => h.schema);

export function executeTool(name, argsJson) {
  const handler = toolHandlers[name];
  if (!handler) {
    return `Error: tool "${name}" not found. Available tools: ${Object.keys(toolHandlers).join(", ")}`;
  }
  const args = JSON.parse(argsJson);
  return handler.execute(args);
}
