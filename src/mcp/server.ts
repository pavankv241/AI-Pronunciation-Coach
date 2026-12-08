/**
 * MCP server (stdio) exposing the pronunciation coach as tools.
 *
 *   MCP_API_TOKEN=<secret> npm run mcp
 *
 * Every tool requires a `token` argument matching MCP_API_TOKEN (fails closed
 * if the variable is unset). Errors are returned as MCP tool errors
 * (isError: true) with a stable code, never as crashes.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { assertAuthorized, RetriesExhaustedError, ToolAuthError, ToolInputError } from "./resilience";
import { generateFeedback, getPassage, listPassages, scoreTranscript } from "./tools";

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const ok = (data: unknown): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
});

function fail(err: unknown): ToolResult {
  let code = "INTERNAL_ERROR";
  if (err instanceof ToolAuthError) code = "UNAUTHORIZED";
  else if (err instanceof ToolInputError) code = "INVALID_INPUT";
  else if (err instanceof RetriesExhaustedError) code = "UPSTREAM_UNAVAILABLE";
  const message = err instanceof Error ? err.message : "Unknown error";
  return { isError: true, content: [{ type: "text", text: JSON.stringify({ code, message }) }] };
}

/** Auth + error handling wrapper applied to every tool. */
function guarded<A extends { token: string }>(fn: (args: A) => unknown | Promise<unknown>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      assertAuthorized(args.token, process.env.MCP_API_TOKEN);
      return ok(await fn(args));
    } catch (err) {
      return fail(err);
    }
  };
}

export function createServer(): McpServer {
  const server = new McpServer({ name: "pronunciation-coach", version: "0.1.0" });
  const token = z.string().describe("API token (must equal MCP_API_TOKEN)");

  server.registerTool(
    "list_passages",
    { description: "List the available read-aloud passages.", inputSchema: { token } },
    guarded(() => listPassages())
  );

  server.registerTool(
    "get_passage",
    {
      description: "Get the full text of a read-aloud passage by id.",
      inputSchema: { token, passage_id: z.string() },
    },
    guarded(({ passage_id }: { token: string; passage_id: string }) => getPassage(passage_id))
  );

  server.registerTool(
    "score_transcript",
    {
      description:
        "Align a speech transcript against a passage and return the pronunciation score breakdown and word-level mistakes.",
      inputSchema: { token, passage_id: z.string(), transcript: z.string().min(1) },
    },
    guarded(({ passage_id, transcript }: { token: string; passage_id: string; transcript: string }) =>
      scoreTranscript(passage_id, transcript)
    )
  );

  server.registerTool(
    "get_feedback",
    {
      description:
        "Generate coaching feedback for a transcript's mistakes using the LLM, with retry/backoff and a local fallback.",
      inputSchema: { token, passage_id: z.string(), transcript: z.string().min(1) },
    },
    guarded(async ({ passage_id, transcript }: { token: string; passage_id: string; transcript: string }) =>
      generateFeedback(scoreTranscript(passage_id, transcript).mistakes)
    )
  );

  return server;
}

async function main() {
  if (!process.env.MCP_API_TOKEN) {
    console.error("MCP_API_TOKEN is not set: all tool calls will be rejected.");
  }
  await createServer().connect(new StdioServerTransport());
}

if (process.argv[1] && /server\.(ts|js)$/.test(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
