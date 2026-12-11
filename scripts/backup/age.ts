// `age`: the job encrypts to the owner's public key; only the restore check decrypts, with the
// owner's key file. Neither prints a key.
import { MIN_AGE_VERSION } from './settings'
import { BackupError, mustRun } from './tools'
import { ageVersion, atLeast } from './versions'

export async function checkAge(): Promise<string> {
  const ran = await mustRun('age --version', 'age', ['--version'])
  const version = ageVersion(ran.stdout)
  if (!version || !atLeast(version, MIN_AGE_VERSION))
    throw new BackupError(
      `age ${MIN_AGE_VERSION.join('.')} or newer is needed (post-quantum keys)`,
    )
  return version.join('.')
}

export async function encrypt(
  recipientsFile: string,
  input: string,
  output: string,
): Promise<void> {
  await mustRun('age (encrypt)', 'age', [
    '--encrypt',
    '--recipients-file',
    recipientsFile,
    '--output',
    output,
    input,
  ])
}

export async function decrypt(
  identityFile: string,
  input: string,
  output: string,
): Promise<void> {
  await mustRun('age (decrypt)', 'age', [
    '--decrypt',
    '--identity',
    identityFile,
    '--output',
    output,
    input,
  ])
}
