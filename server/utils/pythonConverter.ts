import { type CodeConversionRequest, type CodeConversionResult } from "@shared/schema";

interface ConversionPattern {
  pattern: RegExp;
  replacement: string | ((match: string, ...groups: string[]) => string);
  description: string;
}

interface FunctionInfo {
  name: string;
  line: number;
  hasRequests: boolean;
  converted: boolean;
}

export class PythonRequestsConverter {
  private conversionPatterns: ConversionPattern[] = [
    // Import statements
    {
      pattern: /^(\s*)(import requests)(\s*)$/gm,
      replacement: '$1import aiohttp\n$1import asyncio$3',
      description: 'Convert import statements'
    },
    {
      pattern: /^(\s*)(from requests import .+)$/gm,
      replacement: '$1import aiohttp\n$1import asyncio',
      description: 'Convert from-import statements'
    },

    // Session creation
    {
      pattern: /requests\.Session\(\)/g,
      replacement: 'aiohttp.ClientSession()',
      description: 'Convert session creation'
    }
  ];

  public async convertCode(request: CodeConversionRequest): Promise<CodeConversionResult> {
    const startTime = Date.now();
    const { originalCode, options = { useSessionContext: true } } = request;

    try {
      // Analyze original code
      const analysis = this.analyzeCode(originalCode);

      // Apply basic import conversions first
      let convertedCode = originalCode;
      const appliedPatterns: string[] = [];
      const warnings: string[] = [];

      for (const pattern of this.conversionPatterns) {
        const before = convertedCode;
        if (typeof pattern.replacement === 'string') {
          convertedCode = convertedCode.replace(pattern.pattern, pattern.replacement);
        } else {
          convertedCode = convertedCode.replace(pattern.pattern, pattern.replacement);
        }

        if (before !== convertedCode) {
          appliedPatterns.push(pattern.description);
        }
      }

      // Apply comprehensive transformation
      convertedCode = this.transformRequests(convertedCode, analysis);

      // Post-processing fixes
      convertedCode = this.postProcessCode(convertedCode, options);

      // Add main function and session context if needed
      if (options?.useSessionContext !== false && analysis.functionsWithRequests.length > 0) {
        convertedCode = this.addSessionContext(convertedCode, analysis.functionsWithRequests);
      }

      // Calculate stats
      const conversionTime = (Date.now() - startTime) / 1000;
      const totalFunctions = analysis.totalFunctions;
      const convertedFunctions = analysis.functionsWithRequests.length;
      const successRate = totalFunctions > 0 ? (convertedFunctions / totalFunctions) * 100 : 100;

      // Check for potential issues
      const errors = this.findConversionIssues(convertedCode);
      const issuesFound = errors.length;

      if (issuesFound > 0) {
        warnings.push(`Found ${issuesFound} potential issues that may need manual review`);
      }

      return {
        success: true,
        convertedCode,
        stats: {
          totalFunctions,
          convertedFunctions,
          successRate,
          conversionTime,
          issuesFound
        },
        errors,
        warnings: warnings.length > 0 ? warnings : undefined
      };

    } catch (error) {
      const conversionTime = (Date.now() - startTime) / 1000;

      return {
        success: false,
        stats: {
          totalFunctions: 0,
          convertedFunctions: 0,
          successRate: 0,
          conversionTime,
          issuesFound: 1
        },
        errors: [{
          line: 0,
          message: `Conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          severity: 'error'
        }]
      };
    }
  }

  private analyzeCode(code: string): {
    totalFunctions: number;
    functionsWithRequests: FunctionInfo[];
    hasRequests: boolean;
    hasSession: boolean;
  } {
    const lines = code.split('\n');
    const functions: FunctionInfo[] = [];
    let functionsWithRequests: FunctionInfo[] = [];
    let hasRequests = false;
    let hasSession = false;

    // Find all function definitions
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Check for requests usage
      if (line.includes('requests.') || line.includes('import requests')) {
        hasRequests = true;
      }

      // Check for session usage
      if (line.includes('requests.Session') || line.includes('session.')) {
        hasSession = true;
      }

      // Find function definitions
      const funcMatch = line.match(/^\s*def\s+(\w+)\s*\(/);
      if (funcMatch) {
        const funcInfo: FunctionInfo = {
          name: funcMatch[1],
          line: i + 1,
          hasRequests: false,
          converted: false
        };

        // Check if this function contains requests calls
        let j = i + 1;
        let indentLevel = line.match(/^\s*/)?.[0].length || 0;

        while (j < lines.length) {
          const nextLine = lines[j];
          const nextIndent = nextLine.match(/^\s*/)?.[0].length || 0;

          // If we've reached the same or less indentation and it's not empty, we're out of the function
          if (nextLine.trim() && nextIndent <= indentLevel) {
            break;
          }

          if (nextLine.includes('requests.')) {
            funcInfo.hasRequests = true;
            break;
          }

          j++;
        }

        functions.push(funcInfo);
        if (funcInfo.hasRequests) {
          functionsWithRequests.push(funcInfo);
        }
      }
    }

    return {
      totalFunctions: functions.length,
      functionsWithRequests,
      hasRequests,
      hasSession
    };
  }

  private transformRequests(code: string, analysis: any): string {
    const lines = code.split('\n');
    const result: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      const indent = line.match(/^\s*/)?.[0] || '';

      // Convert function definitions that use requests
      const funcMatch = line.match(/^(\s*)def\s+(\w+)\s*\((.*)\)\s*:/);
      if (funcMatch) {
        const funcName = funcMatch[2];
        const funcInfo = analysis.functionsWithRequests.find((f: any) => f.name === funcName);

        if (funcInfo && funcInfo.hasRequests) {
          // Convert to async and add session parameter
          const params = funcMatch[3].trim();
          const newParams = params ? `session, ${params}` : 'session';
          line = `${funcMatch[1]}async def ${funcName}(${newParams}):`;
        }
      }

      // Convert requests calls to async with statements
      const requestsMatch = line.match(/(\s*)(\w+\s*=\s*)?requests\.(get|post|put|delete|patch|head|options)\s*\((.*)\)/);
      if (requestsMatch) {
        const lineIndent = requestsMatch[1];
        const assignment = requestsMatch[2];
        const method = requestsMatch[3];
        const args = requestsMatch[4];

        // Convert to request_racer pattern
        const transformedArgs = this.transformRequestArgs(args);

        if (assignment) {
          const varName = assignment.replace(/\s*=\s*$/, '').trim();

          // Extract service name from function context
          const serviceName = this.extractServiceName(lines, i);

          result.push(`${lineIndent}${varName} = await request_racer.smart_dual_race(`);
          result.push(`${lineIndent}    '${method.toUpperCase()}',`);
          result.push(`${lineIndent}    ${this.extractUrl(transformedArgs)},`);
          result.push(`${lineIndent}    direct_session,`);
          result.push(`${lineIndent}    tor_session,`);
          result.push(`${lineIndent}    service_name='${serviceName}',`);
          result.push(`${lineIndent}    request_type='api',`);
          result.push(`${lineIndent}    ${this.extractRequestParams(transformedArgs)}`);
          result.push(`${lineIndent})`);

          // Skip ahead to find response handling
          let j = i + 1;
          while (j < lines.length) {
            const nextLine = lines[j];
            const nextIndent = nextLine.match(/^\s*/)?.[0] || '';

            if (nextLine.trim() && nextIndent.length <= lineIndent.length) {
              break;
            }

            let modifiedLine = nextLine;

            // Convert response operations to use result structure
            if (nextLine.includes(`${varName}.json()`)) {
              modifiedLine = nextLine.replace(`${varName}.json()`, `${varName}['data']`);
            }
            if (nextLine.includes(`${varName}.text(`)) {
              modifiedLine = modifiedLine.replace(`${varName}.text()`, `${varName}['data']`);
            }
            if (nextLine.includes(`${varName}.text`) && !nextLine.includes(`${varName}.text(`)) {
              modifiedLine = modifiedLine.replace(`${varName}.text`, `${varName}['data']`);
            }
            if (nextLine.includes(`${varName}.status_code`)) {
              modifiedLine = modifiedLine.replace(`${varName}.status_code`, `${varName}['status']`);
            }

            // Ensure proper indentation inside the block for ALL lines
            if (nextLine.trim()) {
              const currentIndent = nextIndent.length;
              const requiredIndent = lineIndent.length + 4; 

              if (currentIndent <= lineIndent.length) {
                const additionalSpaces = ' '.repeat(requiredIndent);
                modifiedLine = additionalSpaces + modifiedLine.trimStart();
              }
            }

            result.push(modifiedLine);
            j++;
          }
          i = j - 1; // Skip processed lines
        } else {
          // No assignment, create temporary response variable
          result.push(`${lineIndent}pass # Unhandled request without assignment`);
        }

        continue;
      }

      result.push(line);
    }

    return result.join('\n');
  }

  private transformRequestArgs(args: string): string {
    if (!args.trim()) return '';

    const argMap: { [key: string]: string } = {};
    const parts = args.split(',');

    for (const part of parts) {
      const match = part.match(/^\s*(\w+)\s*=\s*(.+)/);
      if (match) {
        argMap[match[1].trim()] = match[2].trim();
      }
    }

    return JSON.stringify(argMap);
  }

  private extractUrl(argsString: string): string {
    try {
      const args = JSON.parse(argsString);
      return args.url ? args.url : '""';
    } catch {
      return '""';
    }
  }

  private extractRequestParams(argsString: string): string {
    try {
      const args = JSON.parse(argsString);
      const params: string[] = [];

      if (args.params) params.push(`params=${args.params}`);
      if (args.json) params.push(`json=${args.json}`);
      if (args.data) params.push(`data=${args.data}`);
      if (args.headers) params.push(`headers=${args.headers}`);
      if (args.timeout) params.push(`timeout=${args.timeout}`);

      return params.join(',\n    ');
    } catch {
      return '';
    }
  }

  private extractServiceName(lines: string[], currentIndex: number): string | null {
    for (let i = currentIndex - 1; i >= 0; i--) {
      const line = lines[i];
      const funcMatch = line.match(/^\s*def\s+(\w+)\s*\(/);
      if (funcMatch) {
        return funcMatch[1];
      }
      if (line.trim() && !line.match(/^\s*#/)) {
        break; 
      }
    }
    return null;
  }


  private postProcessCode(code: string, options: any): string {
    let processed = code;

    // Clean up any remaining issues
    processed = processed.replace(/^\s*pass\s*#\s*Process response here\s*$/gm, '');
    processed = processed.replace(/=\s*await request_racer\.smart_dual_race\(\s*\)\s*$/gm, '= None # Placeholder for unhandled request');


    return processed;
  }

  private generateAsyncImports(): string {
    return `import asyncio
import aiohttp
import ssl
import sys
import re
import time
import random
from datetime import datetime
import json
from copy import deepcopy
import string

try:
    from aiohttp_socks import ProxyConnector
    SOCKS_AVAILABLE = True
except ImportError:
    print("⚠️  aiohttp-socks chưa cài đặt. Chỉ chạy Direct connection.")
    print("   Cài đặt: pip install aiohttp-socks")
    SOCKS_AVAILABLE = False

ssl_context = ssl.create_default_context()
ssl_context.check_hostname = False
ssl_context.verify_mode = ssl.CERT_NONE

from fake_useragent import UserAgent`;
  }

  private addSessionContext(code: string, functionsWithRequests: FunctionInfo[]): string {
    // Check if session context is already present or if there are any functions to call
    if (code.includes('async with aiohttp.ClientSession()') || functionsWithRequests.length === 0) {
      return code;
    }

    const functionCalls = functionsWithRequests.map(func =>
      `        # result = await ${func.name}(session, ...)`
    ).join('\n');

    const mainFunctionTemplate = `

# Initialize global objects
ua_pool = SmartUserAgentPool()
request_racer = FlexibleRequestRacer(ua_pool)
tor_manager = AsyncTorManager()

async def main():
    # Get sessions using tor_manager
    direct_session, tor_session, tor_proxy = await tor_manager.get_sessions(0) # Iteration 0

    # Call your async functions here
${functionCalls}
    # Remember to close sessions when done
    await tor_manager.close_sessions()

if __name__ == "__main__":
    asyncio.run(main())`;

    return code + mainFunctionTemplate;
  }

  private findConversionIssues(code: string): Array<{line: number, message: string, severity: 'error' | 'warning' | 'info'}> {
    const issues: Array<{line: number, message: string, severity: 'error' | 'warning' | 'info'}> = [];
    const lines = code.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;

      // Check for remaining synchronous requests calls
      if (line.includes('requests.') && !line.includes('import')) {
        issues.push({
          line: lineNum,
          message: 'Potential unconverted requests call found',
          severity: 'warning'
        });
      }

      // Check for missing await keywords for async operations
      if (line.includes('.json()') && !line.includes('await') && !line.includes('result[\'data\']')) {
        issues.push({
          line: lineNum,
          message: 'Missing await keyword for async operation (.json())',
          severity: 'error'
        });
      }
      if (line.includes('.text()') && !line.includes('await') && !line.includes('result[\'data\']')) {
        issues.push({
          line: lineNum,
          message: 'Missing await keyword for async operation (.text())',
          severity: 'error'
        });
      }

      // Check for session usage without context
      if (line.includes('session.') && !line.includes('async with') && !line.includes('await') && !line.includes('tor_manager')) {
        const prevLines = lines.slice(Math.max(0, i-5), i);
        const hasAsyncWith = prevLines.some(l => l.includes('async with'));

        if (!hasAsyncWith) {
          issues.push({
            line: lineNum,
            message: 'Session usage may need proper async context',
            severity: 'info'
          });
        }
      }
    }

    return issues;
  }
}

// --- Helper Classes to be integrated ---

class SmartUserAgentPool {
    /**
     * Pool User Agents thông minh với rotation và context awareness
     */

    constructor() {
        this.ua_generator = null; // UserAgent placeholder

        this.ua_pools = {
            'desktop_chrome': [
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            ],
            'desktop_firefox': [
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/121.0',
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:109.0) Gecko/20100101 Firefox/121.0',
                'Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/121.0',
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0'
            ],
            'mobile_chrome': [
                'Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1',
                'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
            ],
            'tor_safe': [
                'Mozilla/5.0 (Windows NT 10.0; rv:109.0) Gecko/20100101 Firefox/121.0',
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:109.0) Gecko/20100101 Firefox/121.0',
                'Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/121.0'
            ]
        }

        this.used_agents = {};
    }

    get_smart_agent(connection_type: string = "direct", service_name: string = "", request_type: string = "api"): string {
        let pool_key: string;
        if (connection_type === "tor") {
            pool_key = 'tor_safe';
        } else if (request_type === "mobile") {
            pool_key = 'mobile_chrome';
        } else if (request_type.toLowerCase().includes("api")) {
            pool_key = 'desktop_chrome';
        } else {
            pool_key = random.choice(['desktop_chrome', 'desktop_firefox']);
        }

        const cache_key = `${service_name}_${connection_type}_${pool_key}`;

        if (!(cache_key in this.used_agents)) {
            const agent_pool = this.ua_pools[pool_key];
            const selected_agent = random.choice(agent_pool);
            this.used_agents[cache_key] = selected_agent;
        }

        return this.used_agents[cache_key];
    }

    get_matching_headers(base_headers: { [key: string]: string }, connection_type: string, service_name: string = "", request_type: string = "api"): { [key: string]: string } {
        const headers = deepcopy(base_headers);

        const user_agent = this.get_smart_agent(connection_type, service_name, request_type);

        for (const key in Object.keys(headers)) {
            if (key.toLowerCase() === 'user-agent') {
                delete headers[key];
            }
        }
        headers['User-Agent'] = user_agent;

        if (connection_type === "tor") {
            headers.update({
                'DNT': '1',
                'Upgrade-Insecure-Requests': '1',
            });

            if (user_agent.includes('Firefox')) {
                headers.update({
                    'Sec-Fetch-Dest': 'empty',
                    'Sec-Fetch-Mode': 'cors',
                    'Sec-Fetch-Site': 'same-origin'
                });
            }
        } else {
            if (user_agent.includes('Chrome')) {
                headers.update({
                    'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
                    'sec-ch-ua-mobile': '?0',
                    'sec-ch-ua-platform': '"Windows"'
                });
            }
        }

        return headers;
    }
}

class FlexibleRequestRacer {    
    constructor(private ua_pool: SmartUserAgentPool) {}

    async smart_dual_race(self, method: string, url: string, session_direct: aiohttp.ClientSession, session_tor: aiohttp.ClientSession | null, 
                             service_name: string = "unknown", request_type: string = "api", kwargs: any = {}): Promise<any> {

        async function execute_request(session: aiohttp.ClientSession, connection_type: string): Promise<any> {
            let max_retries = connection_type === "direct" ? 2 : 3;

            for (let attempt = 0; attempt < max_retries; attempt++) {
                try {
                    const request_kwargs = {};
                    for (const [key, value] of Object.entries(kwargs || {})) {
                        if (Array.isArray(value) || typeof value === 'object') {
                            request_kwargs[key] = deepcopy(value);
                        } else {
                            request_kwargs[key] = value;
                        }
                    }

                    const base_headers = request_kwargs['headers'] || {};
                    const optimized_headers = self.ua_pool.get_matching_headers(
                        base_headers, connection_type, service_name, request_type
                    );
                    request_kwargs['headers'] = optimized_headers;

                    const base_timeout = connection_type === "direct" ? 8 : 12;
                    const timeout = new aiohttp.ClientTimeout(
                        total=base_timeout + (attempt * 3),
                        connect=4 + (attempt * 2)
                    );
                    request_kwargs['timeout'] = timeout;

                    if (attempt > 0) {
                        const delay = random.uniform(0.5, 2.0) * (attempt + 1);
                        await asyncio.sleep(delay);
                        console.log(`      🔄 ${connection_type.charAt(0).toUpperCase() + connection_type.slice(1)} retry ${attempt+1}/${max_retries}`);
                    }

                    const start_time = time.time();
                    async with session.request(method, url, **request_kwargs) as response:
                        const elapsed = time.time() - start_time;

                        let response_data;
                        try {
                            if ('application/json' in (response.headers.get('content-type') || '')) {
                                response_data = await response.json();
                            } else {
                                response_data = await response.text();
                            }
                        } catch {
                            response_data = await response.text();
                        }

                        const result = {
                            'status': response.status,
                            'data': response_data,
                            'headers': Object.fromEntries(response.headers),
                            'connection_type': connection_type,
                            'elapsed': elapsed,
                            'url': String(response.url),
                            'method': method,
                            'attempt': attempt + 1
                        };

                        if ([200, 201, 202, 204, 302].includes(response.status)) {
                            if (attempt > 0 || elapsed > 2) {
                                console.log(`      ✅ ${connection_type.charAt(0).toUpperCase() + connection_type.slice(1)} OK (${elapsed.toFixed(2)}s, attempt ${attempt+1})`);
                            }
                            return result;
                        } else if ([429, 503].includes(response.status)) {
                            console.log(`      ⚠️ ${connection_type.charAt(0).toUpperCase() + connection_type.slice(1)} rate limited: ${response.status}`);
                            if (attempt < max_retries - 1) {
                                await asyncio.sleep(random.uniform(2, 5));
                                continue;
                            }
                        } else if (response.status >= 400) {
                            console.log(`      ❌ ${connection_type.charAt(0).toUpperCase() + connection_type.slice(1)} error ${response.status}`);
                            if (attempt === max_retries - 1) {
                                return result;
                            }
                        }
                } catch (e) {
                    const error_msg = String(e).slice(0, 60);
                    console.log(`      ❌ ${connection_type.charAt(0).toUpperCase() + connection_type.slice(1)} exception: ${error_msg}`);

                    if (attempt === max_retries - 1) {
                        return {
                            'status': null,
                            'data': String(e),
                            'connection_type': connection_type,
                            'error': true,
                            'elapsed': 0
                        };
                    }
                }
            }
            return null;
        }

        const tasks = [];

        const direct_task = asyncio.create_task(
            execute_request(session_direct, "direct"),
            name=`${service_name}_direct`
        );
        tasks.push(direct_task);

        if (session_tor !== null) {
            const tor_task = asyncio.create_task(
                execute_request(session_tor, "tor"),
                name=`${service_name}_tor`
            );
            tasks.push(tor_task);
        }

        try {
            const [done, pending] = await asyncio.wait(
                tasks,
                return_when=asyncio.FIRST_COMPLETED,
                timeout=15
            );

            let winner_result = null;
            for (const task of done) {
                if (!task.exception()) {
                    const result = task.result();
                    if (result && [200, 201, 202, 204, 302].includes(result?.status)) {
                        winner_result = result;
                        break;
                    }
                }
            }

            for (const task of pending) {
                task.cancel();
                try { await task; } catch (e) { if (!(e instanceof asyncio.CancelledError)) throw e; }
            }

            if (winner_result) {
                return winner_result;
            }

            for (const task of done) {
                if (!task.exception()) {
                    const result = task.result();
                    if (result) {
                        return result;
                    }
                }
            }

            if (pending.length > 0) {
                console.log(`      🔄 Chờ ${pending.length} connection chậm hơn...`);
                const remaining = await asyncio.gather(...pending, return_exceptions=True);
                for (const result of remaining) {
                    if (typeof result === 'object' && result?.status) {
                        return result;
                    }
                }
            }

        } catch (e) {
            if (e instanceof asyncio.TimeoutError) {
                console.log(`      ⏰ Global timeout for ${service_name}`);
            } else {
                console.log(`      ❌ Race error for ${service_name}: ${e}`);
            }
        } finally {
            for (const task of tasks) {
                if (!task.done()) {
                    task.cancel();
                    try { await task; } catch (e) { if (!(e instanceof asyncio.CancelledError)) throw e; }
                }
            }
        }

        throw new Error(`All connections failed for ${service_name}`);
    }
}

class AsyncTorManager {
    constructor() {
        this.tor_configs = [
            {'proxy_port': 9050},
            {'proxy_port': 9051},
            {'proxy_port': 9052},
            {'proxy_port': 9053},
            {'proxy_port': 10050},
            {'proxy_port': 10051},
            {'proxy_port': 10052},
            {'proxy_port': 10053}            
        ];
        this.current_sessions = {'direct': null, 'tor': null};
    }

    async get_sessions(self, iteration: number): Promise<[aiohttp.ClientSession, aiohttp.ClientSession | null, number | null]> {
        const connector_direct = new aiohttp.TCPConnector(
            ssl=ssl_context,
            limit=15,
            ttl_dns_cache=300,
            use_dns_cache=True,
            keepalive_timeout=30
        );
        const direct_session = new aiohttp.ClientSession(
            connector=connector_direct,
            timeout=new aiohttp.ClientTimeout(total=20, connect=10),
            connector_owner=True
        );

        let tor_session: aiohttp.ClientSession | null = null;
        let tor_proxy: number | null = null;

        if (SOCKS_AVAILABLE) {
            const cycle_position = iteration % this.tor_configs.length;
            const config = this.tor_configs[cycle_position];

            try {
                const connector_tor = ProxyConnector.from_url(`socks5://127.0.0.1:${config['proxy_port']}`);
                tor_session = new aiohttp.ClientSession(
                    connector=connector_tor,
                    timeout=new aiohttp.ClientTimeout(total=25, connect=15),
                    connector_owner=True
                );
                tor_proxy = config['proxy_port'];
                console.log(`  🔗 Sessions: Direct + Tor port ${config['proxy_port']}`);
            } catch (e) {
                console.log(`  ⚠️ Tor setup failed: ${e}`);
                tor_session = null;
            }
        } else {
            console.log(`  🔗 Sessions: Direct only (Tor unavailable)`);
        }

        this.current_sessions = {
            'direct': direct_session,
            'tor': tor_session,
            'tor_proxy': tor_proxy
        };

        return [direct_session, tor_session, tor_proxy];
    }

    async close_sessions(self):
        if (this.current_sessions['direct']) {
            await this.current_sessions['direct'].close();
        }
        if (this.current_sessions['tor']) {
            await this.current_sessions['tor'].close();
        }
    }
}