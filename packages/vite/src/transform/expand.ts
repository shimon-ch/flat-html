import { assetKey, resolveAssetUrls } from "./assets.ts";
import {
  childrenOf,
  getAttr,
  isElement,
  isTemplate,
  lineOf,
  replaceWith,
  setAttr,
  sourcePathOf,
  type ChildNode,
  type Element,
  type ParentNode,
} from "./dom.ts";
import { Scope } from "./evaluator.ts";
import { referencedNames, render, type ExpressionCache, type RenderContext } from "./render.ts";
import { distribute, rootElements } from "./slots.ts";
import { parseFragmentSource, unmarkBraces } from "./source.ts";
import { TemplateError, type TemplateSource, type TransformOptions } from "./types.ts";

/** 展開の間だけ生きる文脈。 */
export interface ExpandContext {
  /** 参照名からテンプレートを探す。同じ名前は 1 回の変換で 1 回だけ解決される */
  resolve(name: string): Promise<TemplateSource | null>;
  /** テンプレートに書かれた資産の URL を解決する。省略時は書き換えない */
  resolveAsset: TransformOptions["resolveAsset"];
  /** 走査している入力のファイルパス。書いたファイルの記録がないノードのエラー表示に使う */
  path: string | undefined;
  /** 構文解析した式の控え。1 回の変換の中で共有する */
  expressions: ExpressionCache;
  /** テンプレートのソースの文字列から、そのテンプレートが式で使う名前（`referencedNames`）を引く控え。1 回の変換の中で共有する */
  referenced: Map<string, ReadonlySet<string>>;
}

const PREFIX = "vhtml-";

/** `vhtml-*` 要素の参照名。参照でなければ `undefined`。 */
export function referenceName(el: Element): string | undefined {
  return el.tagName.startsWith(PREFIX) && el.tagName.length > PREFIX.length
    ? el.tagName.slice(PREFIX.length)
    : undefined;
}

/**
 * `root` 以下の `vhtml-*` 参照を 1 回の走査で展開する（ADR-0010）。
 * 展開結果は再走査しない。`stack` にある名前（展開中のテンプレート自身とその祖先）は
 * Custom Element として残すため展開しない。素の `<template>` の中身は不活性のまま触らない。
 */
export async function expandReferences(
  root: ParentNode,
  ctx: ExpandContext,
  stack: readonly string[],
): Promise<void> {
  for (const child of childrenOf(root)) {
    if (!isElement(child) || isTemplate(child)) continue;
    const name = referenceName(child);
    if (name === undefined || stack.includes(name)) {
      await expandReferences(child, ctx, stack);
      continue;
    }
    await expandReferences(child, ctx, stack);
    replaceWith(child, await expandOne(child, name, ctx, stack));
  }
}

/**
 * `source` を解析したテンプレート `fragment` が式で使う名前を返す。描画より前に呼ぶ。
 * 同じソースの文字列のテンプレートは、1 回の変換の中で 1 回だけ数え、`cache` の結果を使い回す。
 * パスが同じでもソースが違えば別に数える。
 */
function namesUsedBy(
  source: string,
  fragment: ParentNode,
  renderContext: RenderContext,
  cache: ExpandContext["referenced"],
): ReadonlySet<string> {
  const cached = cache.get(source);
  if (cached !== undefined) return cached;
  const names = referencedNames(fragment, renderContext);
  cache.set(source, names);
  return names;
}

/**
 * 参照タグ `el` を 1 つ展開し、置き換えるノードを返す。
 * テンプレートの字面で式に使われない引数は、資産でない根要素へ透過する（ADR-0010 / ADR-0033）。
 * 資産の要素（ADR-0023）は、透過する引数のうち `slot` だけを受け取り、根要素と同じ差し込み先へ入る（ADR-0033）。
 */
async function expandOne(
  el: Element,
  name: string,
  ctx: ExpandContext,
  stack: readonly string[],
): Promise<ChildNode[]> {
  const template = await ctx.resolve(name);
  if (!template) {
    throw new TemplateError(
      `<vhtml-${name}> のテンプレートが見つからない`,
      sourcePathOf(el, ctx.path),
      lineOf(el),
    );
  }
  const fragment = parseFragmentSource(template.source, template.path);
  if (ctx.resolveAsset) await resolveAssetUrls(fragment, template.path, ctx.resolveAsset);
  const args = Object.fromEntries(el.attrs.map((a) => [a.name, unmarkBraces(a.value)]));
  const renderContext = { path: template.path, expressions: ctx.expressions };
  const used = namesUsedBy(template.source, fragment, renderContext, ctx.referenced);
  render(fragment, new Scope(args), renderContext);
  await expandReferences(fragment, { ...ctx, path: template.path }, [...stack, name]);
  distribute(fragment, childrenOf(el));

  const passthrough = el.attrs.filter((a) => !used.has(a.name));
  const roots = rootElements(fragment);
  for (const asset of roots.filter((r) => assetKey(r) !== undefined)) {
    for (const attr of passthrough) if (attr.name === "slot") setAttr(asset, attr.name, attr.value);
  }
  for (const root of roots.filter((r) => assetKey(r) === undefined)) {
    for (const attr of passthrough) {
      const existing = attr.name === "class" ? getAttr(root, "class") : undefined;
      setAttr(root, attr.name, existing ? `${existing} ${attr.value}` : attr.value);
    }
    setAttr(root, "data-vhtml", name);
  }
  return childrenOf(fragment);
}
