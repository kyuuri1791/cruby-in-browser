// Ruby のソースの元の内容と、ユーザーが書き換えた内容（ページを開いている間だけメモリに持つ）
"use client";

export type Manifest = {
  /** dir はブラウザの中で置くフォルダ（省略時は ruby） */
  editable: { name: string; label: string; dir?: string }[];
};

let manifestPromise: Promise<Manifest> | null = null;
export const loadManifest = () =>
  (manifestPromise ??= fetch("/cruby/assets/manifest.json", { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error("manifest.json を読み込めませんでした");
    return r.json() as Promise<Manifest>;
  }));

const originals = new Map<string, Promise<string>>();
export function loadOriginal(name: string): Promise<string> {
  if (!originals.has(name)) {
    // Makefile 以外は Ruby のソース（array なら src/array.c、vm_inc なら src/vm.inc）
    const p = (name === "Makefile" ? Promise.resolve("Makefile") : loadManifest().then((m) => m.editable.find((e) => e.name === name)?.label ?? `${name}.c`)).then((label) =>
      fetch(label === "Makefile" ? "/cruby/assets/Makefile" : `/cruby/assets/src/${label}`, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`${label} を読み込めませんでした`);
        return r.text();
      }),
    );
    originals.set(name, p);
    p.catch(() => originals.delete(name));
  }
  return originals.get(name)!;
}

// 書き換えた内容は、ページを開いている間だけメモリに持つ（再読み込みすると元に戻る）
const edits = new Map<string, string>();

export const getEdit = (key: string) => edits.get(key);

export function setEdit(key: string, text: string | undefined) {
  if (text === undefined) edits.delete(key);
  else edits.set(key, text);
}

export function clearCEdits() {
  for (const key of [...edits.keys()]) {
    if (!key.endsWith(".rb") && !key.startsWith("bin/") && key !== ".rspec") edits.delete(key);
  }
}
