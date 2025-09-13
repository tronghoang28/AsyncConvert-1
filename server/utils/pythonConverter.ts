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

        if (assignment) {
          const varName = assignment.replace(/\s*=\s*$/, '').trim();

          // Simple aiohttp conversion
          result.push(`${lineIndent}async with session.${method}(${args}) as ${varName}:`);
          result.push(`${lineIndent}    ${varName}_data = await ${varName}.json()`);

          // Process following lines that use the response
          let j = i + 1;
          while (j < lines.length && j < i + 10) { // Look ahead max 10 lines
            const nextLine = lines[j];
            if (nextLine.trim() === '') {
              result.push(nextLine);
              j++;
              continue;
            }

            const nextIndent = nextLine.match(/^\s*/)?.[0] || '';
            if (nextIndent.length <= lineIndent.length && nextLine.trim()) {
              break; // End of block
            }

            let modifiedLine = nextLine;

            // Convert response operations
            if (nextLine.includes(`${varName}.json()`)) {
              modifiedLine = nextLine.replace(`${varName}.json()`, `${varName}_data`);
            }
            if (nextLine.includes(`${varName}.text()`)) {
              modifiedLine = modifiedLine.replace(`${varName}.text()`, `await ${varName}.text()`);
            }
            if (nextLine.includes(`${varName}.status_code`)) {
              modifiedLine = modifiedLine.replace(`${varName}.status_code`, `${varName}.status`);
            }

            result.push(modifiedLine);
            j++;
          }
          i = j - 1; // Skip processed lines
        } else {
          // No assignment, simple conversion
          result.push(`${lineIndent}async with session.${method}(${args}) as response:`);
          result.push(`${lineIndent}    pass  # Process response here`);
        }
        continue;
      }

      result.push(line);
    }

    return result.join('\n');
  }

  private extractServiceName(lines: string[], currentIndex: number): string {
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
    return 'unknown_service';
  }

  private postProcessCode(code: string, options: any): string {
    let processed = code;

    // Clean up any remaining issues
    processed = processed.replace(/^\s*pass\s*#\s*Process response here\s*$/gm, '');
    processed = processed.replace(/=\s*await request_racer\.smart_dual_race\(\s*\)\s*$/gm, '= None # Placeholder for unhandled request');

    return processed;
  }

  private addSessionContext(code: string, functionsWithRequests: FunctionInfo[]): string {
    // Check if session context is already present
    if (code.includes('async with aiohttp.ClientSession()') || functionsWithRequests.length === 0) {
      return code;
    }

    const functionCalls = functionsWithRequests.map(func =>
      `        # result = await ${func.name}(session, ...)`
    ).join('\n');

    const mainFunctionTemplate = `

async def main():
    async with aiohttp.ClientSession() as session:
        # Call your async functions here
${functionCalls}
        pass

if __name__ == "__main__":
    import asyncio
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
      if (line.includes('.json()') && !line.includes('await') && !line.includes('_data')) {
        issues.push({
          line: lineNum,
          message: 'Missing await keyword for async operation (.json())',
          severity: 'error'
        });
      }

      if (line.includes('.text()') && !line.includes('await')) {
        issues.push({
          line: lineNum,
          message: 'Missing await keyword for async operation (.text())',
          severity: 'error'
        });
      }
    }

    return issues;
  }
}