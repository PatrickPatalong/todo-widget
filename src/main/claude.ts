import { spawn } from 'child_process'

export interface SpawnClaudeOptions {
  // Force a specific named agent (project `.claude/agents/<name>.md`, resolved from cwd).
  agent?: string
  // Working directory the CLI runs in — determines which project agents + CLAUDE.md load.
  cwd?: string
}

export function spawnClaude(message: string, opts: SpawnClaudeOptions = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = ['-p', '--dangerously-skip-permissions']
    if (opts.agent) args.push('--agent', opts.agent)
    args.push('-')

    const proc = spawn('claude', args, {
      shell: true,
      cwd: opts.cwd,
      env: { ...process.env },
    })

    let stdout = ''
    let stderr = ''

    proc.stdout.on('data', (d: Buffer) => { stdout += d.toString() })
    proc.stderr.on('data', (d: Buffer) => { stderr += d.toString() })

    proc.on('close', code => {
      if (code === 0) resolve(stdout.trim())
      else reject(new Error(stderr || `claude exited with code ${code}`))
    })

    proc.on('error', reject)

    proc.stdin.write(message, 'utf-8')
    proc.stdin.end()
  })
}
