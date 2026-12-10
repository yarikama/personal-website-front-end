// Projects whose cover is a drawn, moving figure instead of the image stored
// with the project. The stored cover stays the share image (og:image).
import { catalog } from '../components/figures/catalog'
import { drop } from '../components/figures/drop'
import { gantt } from '../components/figures/gantt'
import { grow } from '../components/figures/grow'
import { keep } from '../components/figures/keep'
import { lifts } from '../components/figures/lifts'
import { onebox } from '../components/figures/onebox'
import { reach } from '../components/figures/reach'
import { rocker } from '../components/figures/rocker'
import { spout } from '../components/figures/spout'
import { table } from '../components/figures/table'
import { thread } from '../components/figures/thread'
import { platters } from '../components/figures/platters'
import type { FigureDef } from '../components/figures/types'

export const figures: Record<string, FigureDef> = {
  'homelab-self-hosted-llm-platform': onebox,
  'prompt-aware-image-token-pruning': keep,
  'defending-llm-agents-against-tool-schema-poisoning': rocker,
  'cross-size-generalization-gnn-job-shop-scheduling': grow,
  'agentic-hybrid-graph-vector-rag-system': spout,
  'multi-agent-ai-system-with-rag': catalog,
  'relational-database-engine-from-scratch': platters,
  'ricebook-full-stack-social-network': thread,
  'chat-bar-real-time-multiplayer-game-server': table,
  'ai-fitness-motion-classification-with-mediapipe': lifts,
  'elderly-care-map-platform': reach,
  'bayesian-optimization-genetic-algorithm-job-shop-scheduling': gantt,
  'ai-game-agents-tetris-arena': drop,
}

export const figureOf = (slug: string | undefined) => (slug ? figures[slug] : undefined)
