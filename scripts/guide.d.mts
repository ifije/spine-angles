// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Wolfray Applied Technologies, LLC

// Types for scripts/guide.mjs (the guide's composer), for the app and the tests.

export interface HelpItem {
  title: string
  text: string
  /** A path in the repository: the item is left out wherever this file does not exist. */
  needs?: string
}
export interface HelpButton {
  /** The button's id in index.html, or its data-tool value. */
  id: string
  /** Which bar it is on. */
  bar: string
  /** Its visible label. */
  name: string
  text: string
  needs?: string
}
/** A phrase of what the app gives ("the GAP score"). */
export interface HelpPhrase {
  text: string
  needs?: string
}
/** Who made the app, and the line that says how to reach them (its lead, then the words that link to the issues page). */
export interface MadeBy {
  text: string
  contactLead?: string
  contactLink?: string
  /** A caution after the link (the issues page is public). */
  contactNote?: string
}
export interface Help {
  quickStart: HelpItem[]
  buttons: HelpButton[]
  notThere: HelpItem[]
  gives?: HelpPhrase[]
  /** The app in plain words, sentence by sentence. */
  describe?: HelpPhrase[]
  madeBy?: MadeBy
}
export type Exists = (path: string) => boolean
export interface GuideInput {
  readme: string
  help: Help
  version: string
  date: string
  exists: Exists
}

export const SITE: string
export const REPO: string
export const BLOB: string
export const README_URL: string
export const LLMS_URL: string
export const LLMS_FULL_URL: string
export const XRAY: string
export const ISSUES_URL: string
export const TAGLINE: string

export function needsOf(help: Help): string[]
export function included(help: Help, exists: Exists): Help
export function givesText(help: Help, exists: Exists): string
export function metaDescription(help: Help, exists: Exists): string
export function aboutMd(help: Help, exists: Exists): string
export function metaHtml(help: Help, exists: Exists, indent?: string): string
export function madeByHtml(help: Help, indent?: string): string
export function givesHtml(help: Help, exists: Exists, indent?: string): string
export function quickStartMd(help: Help, exists: Exists): string
export function buttonsMd(help: Help, exists: Exists, level?: string): string
export function notThereMd(help: Help, exists: Exists): string
export function readmeBlocks(help: Help, exists: Exists): Record<string, string>
export function helpHtml(help: Help, exists: Exists, indent?: string): string
export function htmlBlocks(help: Help, exists: Exists): Record<string, string>
export function markers(name: string, indent?: string): [string, string]
export function getBlock(text: string, name: string): string | null
export function setBlock(text: string, name: string, content: string): string
export function staleBlocks(text: string, blocks: Record<string, string>): string[]
export function readmeSections(readme: string): { heading: string | null; body: string }[]
export function privacyLead(readme: string): string
export function absoluteLinks(md: string): string
export function facts(readme: string, help?: Help, exists?: Exists): string[]
export function llmsTxt(input: { readme: string; version: string; date: string; help?: Help; exists?: Exists }): string
export function llmsFullPreface(input: GuideInput): string
export function llmsFullTxt(input: GuideInput): string
