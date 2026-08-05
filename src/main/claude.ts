import { spawn } from 'child_process'

export function spawnClaude(message: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('claude', ['-p', '--dangerously-skip-permissions', '-'], {
      shell: true,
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
