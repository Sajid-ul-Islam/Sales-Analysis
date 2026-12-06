import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createMcpServer } from '@/lib/mcpServer';
import { safeCompare } from '@/lib/auth/session';
import { validateApiRequest } from '@/lib/auth/apiAuth';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function isAuthorized(req: Request): boolean {
  const secret = process.env.MCP_SECRET;
  if (secret) {
    const authHeader = req.headers.get('authorization') || '';
    return safeCompare(authHeader, `Bearer ${secret}`);
  }
  if (process.env.NODE_ENV === 'production') {
    return validateApiRequest(req, { requiredRole: 'operator', allowDemo: false }).authenticated;
  }
  // Allow seamless local inspection only in non-production when MCP_SECRET is unset
  return true;
}

export async function POST(req: Request): Promise<Response> {
  if (!isAuthorized(req)) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32002, message: 'Unauthorized: Invalid or missing MCP_SECRET Bearer token.' },
        id: null,
      }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Header normalization: ensure application/json and text/event-stream are in Accept header
  const headers = new Headers(req.headers);
  const accept = headers.get('accept') || '';
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
    headers.set('accept', 'application/json, text/event-stream');
  }

  const normalizedReq = new Request(req, { headers });
  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // Stateless mode for Next.js App Router
    enableJsonResponse: true,
  });

  await server.connect(transport);
  return transport.handleRequest(normalizedReq);
}

export async function GET(req: Request): Promise<Response> {
  if (!isAuthorized(req)) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized: Invalid or missing MCP_SECRET Bearer token.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const accept = req.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) {
    const server = createMcpServer();
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    await server.connect(transport);
    return transport.handleRequest(req);
  }

  return new Response(
    JSON.stringify(
      {
        status: 'online',
        server: 'deen-sales-mcp',
        version: '2.4.0',
        description: 'DEEN Commerce Reconciliation Engine WebMCP Server Gateway',
        endpoints: {
          mcp: '/api/mcp',
        },
        resources: [
          'orders://live',
          'metrics://kpi_summary',
          'statements://month/{month}',
          'theme://current',
        ],
        tools: [
          'query_reconciled_orders',
          'run_knapsack_reconciliation',
          'evaluate_customer_phone',
          'get_kpi_overview',
          'get_monthly_statement',
          'trigger_excel_export',
          'set_theme_background',
        ],
      },
      null,
      2
    ),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
}

export async function OPTIONS(): Promise<Response> {
  const allowedOrigin = process.env.MCP_ALLOWED_ORIGIN || '*';
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
    },
  });
}
