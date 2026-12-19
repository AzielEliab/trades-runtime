/** Agent Phonebook claim file. Static public identity. No tenant data. */
export function agentPhonebook(): {
  agents: Array<{
    name: string;
    description: string;
    endpoint: string;
    protocol: string;
    homepage: string;
    tags: string[];
  }>;
} {
  return {
    agents: [
      {
        name: "io.github.AzielEliab/trades-runtime",
        description:
          "Local-first BYO MCP runtime for HVAC, plumbing, electrical, sewer, and cross-trades shop operations. Read-only public demo Worker with no tenant data.",
        endpoint: "https://trades-runtime.vibelock.workers.dev/mcp",
        protocol: "mcp",
        homepage: "https://github.com/AzielEliab/trades-runtime",
        tags: ["mcp", "hvac", "plumbing", "electrical", "sewer", "trades", "field-service", "local-first"]
      }
    ]
  };
}
