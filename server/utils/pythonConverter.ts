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
        
        // Parse arguments to handle data, json, headers, etc.
        const transformedArgs = this.transformRequestArgs(args);
        
        if (assignment) {
          const varName = assignment.replace(/\s*=\s*$/, '').trim();
          result.push(`${lineIndent}async with session.${method}(${transformedArgs}) as ${varName}:`);
          
          // Look ahead for response usage and convert it
          let j = i + 1;
          let foundResponseUsage = false;
          
          while (j < lines.length) {
            const nextLine = lines[j];
            const nextIndent = nextLine.match(/^\s*/)?.[0] || '';
            
            // If we're past the indentation of the async with, break
            if (nextLine.trim() && nextIndent.length <= lineIndent.length) {
              break;
            }
            
            let modifiedLine = nextLine;
            
            // Convert response operations and ensure proper indentation
            if (nextLine.includes(`${varName}.json()`)) {
              modifiedLine = nextLine.replace(`${varName}.json()`, `await ${varName}.json()`);
              foundResponseUsage = true;
            }
            if (nextLine.includes(`${varName}.text(`)) {
              modifiedLine = modifiedLine.replace(`${varName}.text()`, `await ${varName}.text()`);
              foundResponseUsage = true;
            }
            if (nextLine.includes(`${varName}.text`) && !nextLine.includes(`${varName}.text(`)) {
              modifiedLine = modifiedLine.replace(`${varName}.text`, `await ${varName}.text()`);
              foundResponseUsage = true;
            }
            if (nextLine.includes(`${varName}.status_code`)) {
              modifiedLine = modifiedLine.replace(`${varName}.status_code`, `${varName}.status`);
              foundResponseUsage = true;
            }
            
            // Ensure proper indentation inside the async with block for ALL lines
            if (nextLine.trim()) {
              const currentIndent = nextIndent.length;
              const requiredIndent = lineIndent.length + 4; // Add 4 spaces for async with block
              
              if (currentIndent <= lineIndent.length) {
                // This line needs to be indented to be inside the async with block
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
          result.push(`${lineIndent}async with session.${method}(${transformedArgs}) as response:`);
          result.push(`${lineIndent}    pass  # Process response here`);
        }
        
        continue;
      }
      
      result.push(line);
    }
    
    return result.join('\n');
  }
  
  private transformRequestArgs(args: string): string {
    if (!args.trim()) return '';
    
    // Handle common argument patterns
    let transformed = args;
    
    // Convert data parameter (form data)
    transformed = transformed.replace(/data\s*=\s*([^,}]+)/g, 'data=$1');
    
    // Convert json parameter
    transformed = transformed.replace(/json\s*=\s*([^,}]+)/g, 'json=$1');
    
    // Headers remain the same
    transformed = transformed.replace(/headers\s*=\s*([^,}]+)/g, 'headers=$1');
    
    // Convert params to params
    transformed = transformed.replace(/params\s*=\s*([^,}]+)/g, 'params=$1');
    
    return transformed;
  }

  private postProcessCode(code: string, options: any): string {
    let processed = code;
    
    // Clean up any remaining issues
    processed = processed.replace(/^\s*pass\s*#\s*Process response here\s*$/gm, '');
    
    return processed;
  }

  private addSessionContext(code: string, functionsWithRequests: FunctionInfo[]): string {
    // Don't add if already has session context
    if (code.includes('async with aiohttp.ClientSession()')) {
      return code;
    }

    const mainFunctionTemplate = `

# Usage example with session context
async def main():
    async with aiohttp.ClientSession() as session:
        # Call your async functions here
${functionsWithRequests.map(func => 
  `        # result = await ${func.name}(session, ...)`
).join('\n')}
        pass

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

      // Check for missing await keywords
      if (line.includes('.json()') && !line.includes('await')) {
        issues.push({
          line: lineNum,
          message: 'Missing await keyword for async operation',
          severity: 'error'
        });
      }

      // Check for session usage without context
      if (line.includes('session.') && !line.includes('async with') && !line.includes('await')) {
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