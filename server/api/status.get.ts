// Tells the page whether Claude features can run on this deployment.
export default defineEventHandler(() => ({ claude: hasClaudeKey() }))
