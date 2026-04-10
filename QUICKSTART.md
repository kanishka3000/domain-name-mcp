# Quick Start Guide

## Test the Server (HTTP Mode)

1. Start the server:
```bash
npm run start:http
```

2. In another terminal, test it:
```bash
# Health check
curl http://localhost:6005/health

# Check available domain
curl http://localhost:6005/check/my-super-unique-domain-12345.com

# Check registered domain
curl http://localhost:6005/check/github.com
```

## Use with Claude Desktop

1. Build the project:
```bash
npm run build
```

2. Add this to your Claude Desktop config file:
   - **Mac**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "domain-checker": {
      "command": "node",
      "args": [
        "/Users/kanishka.weerasekara/Work/domain-checker-mcp/dist/index.js"
      ],
      "env": {
        "WHOISJSON_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

3. Restart Claude Desktop

4. You can now ask Claude to check domain availability:
   - "Is example.com available?"
   - "Check if myawesomesite.com is taken"

## API Limits

⚠️ **Remember**: 20 requests/minute, 1000 requests/month

## Understanding the Response

**Available domain:**
```json
{
  "available": true,
  "registered": false,
  "domain": "mysite.com"
}
```

**Registered domain:**
```json
{
  "available": false,
  "registered": true,
  "domain": "github.com",
  "created": "2007-10-09 18:20:50",
  "expires": "2026-10-09 18:20:50",
  "registrar": "Markmonitor Inc.",
  "nameservers": ["dns1.p08.nsone.net", ...],
  "daysUntilExpiry": 183
}
```
