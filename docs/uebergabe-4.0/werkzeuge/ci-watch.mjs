// node tmp/ci-watch.mjs <full sha>: waits until the deploy run of a commit has finished. Public API, no token, one request a minute.
const sha = process.argv[2];
const api = 'https://api.github.com/repos/C0deWiz4rd010/pitch-legends/actions';
const get = async (url) => {
  const response = await fetch(url, { headers: { 'User-Agent': 'generic-client' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
const started = Date.now();
while (Date.now() - started < 60 * 60_000) {
  try {
    const { workflow_runs: runs } = await get(`${api}/runs?head_sha=${sha}`);
    const run = runs.find((entry) => entry.name.startsWith('Deploy'));
    if (run) {
      const { jobs } = await get(`${api}/runs/${run.id}/jobs`);
      const state = Object.fromEntries(jobs.map((job) => [job.name, job.conclusion ?? job.status]));
      if (['success', 'failure', 'cancelled'].includes(state.quality) && (state.quality !== 'success' || state.deploy === 'success' || run.status === 'completed')) {
        console.log(run.html_url, JSON.stringify(state));
        for (const job of jobs) for (const step of job.steps ?? []) if (step.conclusion === 'failure') console.log(`failed: ${job.name} / ${step.name}`);
        process.exit(state.quality === 'success' ? 0 : 1);
      }
    }
  } catch (error) { console.log(String(error)); }
  await new Promise((done) => setTimeout(done, 65_000));
}
console.log('timeout'); process.exit(2);
