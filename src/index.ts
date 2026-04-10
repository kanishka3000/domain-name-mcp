import express, { Request, Response } from 'express';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import dotenv from 'dotenv';

// Load environment variables (only if .env file exists, for local testing)
// MCP clients like Claude Desktop pass env vars directly, so this is optional
if (process.argv[2] === 'http') {
  dotenv.config();
}

const API_KEY = process.env.WHOISJSON_API_KEY;
const PORT = process.env.PORT || 6005;

if (!API_KEY) {
  console.error('ERROR: WHOISJSON_API_KEY not found in environment variables');
  process.exit(1);
}

/**
 * Check if a domain is available by querying WhoisJSON API
 * @param domain - The domain name to check (e.g., "example.com")
 * @returns Object with domain availability and registration info
 */
async function checkDomainAvailability(domain: string) {
  const url = `https://whoisjson.com/api/v1/whois?domain=${encodeURIComponent(domain)}`;

  const response = await fetch(url, {
    headers: {
      'Authorization': `TOKEN=${API_KEY}`,
    },
  });

  if (!response.ok) {
    throw new Error(`WhoisJSON API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as any;

  // If domain is registered, return detailed info
  if (data.registered) {
    return {
      available: false,
      registered: true,
      domain: data.name,
      created: data.created,
      expires: data.expires,
      registrar: data.registrar?.name,
      nameservers: data.nsAnalysis?.list || [],
      daysUntilExpiry: data.expiration?.daysLeft,
    };
  }

  // Domain is available
  return {
    available: true,
    registered: false,
    domain: domain,
  };
}

/**
 * Create and configure the MCP server
 */
function createMCPServer() {
  const server = new Server(
    {
      name: 'domain-checker-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Define available tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'check_domain',
          description: 'Check if a domain name is available for registration. Returns availability status and registration details if the domain is taken.',
          inputSchema: {
            type: 'object',
            properties: {
              domain: {
                type: 'string',
                description: 'The domain name to check (e.g., "example.com", "mysite.org")',
              },
            },
            required: ['domain'],
          },
        },
      ],
    };
  });

  // Handle tool execution
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === 'check_domain') {
      const domain = request.params.arguments?.domain as string;

      if (!domain) {
        throw new Error('Domain parameter is required');
      }

      try {
        const result = await checkDomainAvailability(domain);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ error: errorMessage }, null, 2),
            },
          ],
          isError: true,
        };
      }
    }

    throw new Error(`Unknown tool: ${request.params.name}`);
  });

  return server;
}

/**
 * Create Express server for HTTP endpoints (optional, for testing)
 */
function createExpressServer() {
  const app = express();
  app.use(express.json());

  // Health check endpoint
  app.get('/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'domain-checker-mcp' });
  });

  // Domain check endpoint
  app.get('/check/:domain', async (req: Request, res: Response) => {
    const domain = req.params.domain as string;

    try {
      const result = await checkDomainAvailability(domain);
      res.json(result);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: errorMessage });
    }
  });

  return app;
}

/**
 * Main entry point
 */
async function main() {
  // Determine if we're running as MCP server or HTTP server
  const mode = process.argv[2];

  if (mode === 'http') {
    // Start Express HTTP server for testing
    const app = createExpressServer();
    app.listen(PORT, () => {
      console.log(`Domain Checker HTTP server running on http://localhost:${PORT}`);
      console.log(`Test it: curl http://localhost:${PORT}/check/example.com`);
    });
  } else {
    // Start MCP server (stdio mode)
    const server = createMCPServer();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('Domain Checker MCP Server running on stdio');
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
