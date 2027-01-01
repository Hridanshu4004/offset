// `npm run bench` makes the scenes, scores every method and writes both result files.
import { writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const { module } = await runnerImport('/bench/benchmark.ts')
const results = module.runBenchmark()
writeFileSync('bench/results.json', `${JSON.stringify(results, null, 2)}\n`)
writeFileSync('bench/RESULTS.md', module.report(results))
console.log(module.report(results))
