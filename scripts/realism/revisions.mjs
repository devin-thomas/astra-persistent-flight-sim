// The scratch commit is a receipt ID, not a remote Git reference. Resolve the
// corresponding GitHub revision by checking the actual app bytes instead.
import { digest } from './harness.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

export const revisions = {
  control: [
    'b336c3c29a5201a614a36c88eec559d709f44657',
    'b336c3c29a5201a614a36c88eec559d709f44657',
    '8ea45a5a78d2355f5b91d13a704c7c66b99ca15f',
    '69957ad4eb19ef6c4d4232fd0d3f9210250a99d0ce151f03f15276e51b0d6799',
  ],
  ice: [
    'dc203a9fbae7888aa1f7d9d6fbff14b6d22408b7',
    '5b5a1c813a488d5beade87643af15693afa924dc',
    '48fb00e0bd821d8b58e160aa3da87bfaaad9a7ed',
    '49224506cd601b3e04b91a5d8a6acb147ab0a9af06a998f1c546828428e1bd95',
  ],
  heat: [
    'c6b872f2c8bbd7d4fc40fbdd0cab972a7c76fb2a',
    '7604eb497e2c6d5ebd21111eac94234b72a7c60c',
    '071a8adbb12f30b1ce918d617891b21f45e6a7af',
    'b8e12458e6c56af0e28aa7b46a9f04193c15332854367d9bf4080f2b861687e8',
  ],
  ferry: [
    '1d1b9810b8baa600ad3c8c6bfbd51ea746ee3838',
    '00fc623e31c5ab25e1d1121fa8edc6f2abdbe474',
    'e5d84be1b93c72eec4bd8eeea35a7cffb366e4b4',
    '812c775d9c9bf903a1016244e97efcea271773969b1b265d488def9d23a5e844',
  ],
  summit: [
    'a39309aac4afd53d272a8417fb7776e4a5ee6d48',
    '06115b3b4077ad90423e6aed31e50a080c3f9ec7',
    '4d63a4a639e5b9e178c6fcc82b007c3fa841b3fa',
    '6f25d27cfca93d606341f254a1a2c90a771df48e16d6db80eb22aafa6b37b8fe',
  ],
}
export function checkSource(name, cwd) {
  const [published, measured, tree, key] = revisions[name]
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', cwd }).trim()
  const revision = git('rev-parse', 'HEAD')
  assert.ok([published, measured].includes(revision), name + ': expected locked checkout')
  assert.equal(git('rev-parse', 'HEAD:src'), tree)
  const actual = digest(
    git(
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      'src',
      'public',
      'index.html',
      'package-lock.json',
      'vite.config.ts',
    )
      .split('\0')
      .filter(Boolean)
      .map((k) => [k, digest(readFileSync(join(cwd, k)))]),
  )
  assert.equal(actual, key)
  return { revision, tree, actual }
}
if (process.argv.includes('--worktrees')) {
  const prefix = process.argv.find((k) => k.startsWith('--prefix='))?.slice(9) ?? '../flight-realism-'
  for (const name of Object.keys(revisions)) console.log(name, checkSource(name, prefix + name))
}
