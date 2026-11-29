// ブラウザで編集・再ビルドできる Ruby のソースファイル
//   lib        … まとめる共有ライブラリ（省略時は EDIT_LIBS の先頭）
//   includedBy … 単独ではコンパイルせず、そのファイルに #include されるもの
//   dir        … ブラウザの中で置くフォルダ（省略時は ruby。build は Ruby のビルドで生成されたファイル）
//   name は out/ の下の名前で、ruby/ の下のパスから .c を除いたもの（prism/prism.c なら prism/prism）
export const EDITABLE = [
  { name: 'version', label: 'version.c', lib: 'libruby-version.so' },
  { name: 'array', label: 'array.c', lib: 'libruby-array.so' },
  { name: 'string', label: 'string.c', lib: 'libruby-string.so' },
  { name: 'numeric', label: 'numeric.c', lib: 'libruby-numeric.so' },
  { name: 'hash', label: 'hash.c', lib: 'libruby-hash.so' },
  { name: 'object', label: 'object.c', lib: 'libruby-object.so' },
  { name: 'range', label: 'range.c', lib: 'libruby-range.so' },
  { name: 'time', label: 'time.c', lib: 'libruby-time.so' },
  { name: 'proc', label: 'proc.c', lib: 'libruby-proc.so' },
  { name: 'class', label: 'class.c', lib: 'libruby-class.so' },
  // VM は別の共有ライブラリにする（asyncify に最適化をかけないと、Ruby の実行全体が遅くなるため）
  { name: 'vm', label: 'vm.c', lib: 'libruby-vm.so' },
  // vm.c が #include している .c。単独ではコンパイルせず、書き換えると vm.bc を作り直す
  { name: 'vm_eval', label: 'vm_eval.c', includedBy: 'vm' },
  { name: 'vm_method', label: 'vm_method.c', includedBy: 'vm' },
  { name: 'vm_insnhelper', label: 'vm_insnhelper.c', includedBy: 'vm' },
  // 命令の本体。insns.def から生成されたものを vm_exec.c が #include している（命令の追加はできない）
  { name: 'vm_inc', label: 'vm.inc', dir: 'build', includedBy: 'vm' },
  // パーサ（prism。字句解析と構文解析）と、AST を命令列にするコンパイラ（compile.c が prism_compile.c を #include）
  { name: 'prism/prism', label: 'prism.c', dir: 'ruby/prism', lib: 'libruby-prism.so' },
  { name: 'compile', label: 'compile.c', lib: 'libruby-compile.so' },
  { name: 'prism_compile', label: 'prism_compile.c', includedBy: 'compile' },
];
/** ブラウザの中のパス（ruby/array.c、build/vm.inc） */
export const srcPath = (e) => `${e.dir ?? 'ruby'}/${e.label}`;

// Ruby の configure が選ぶ warnflags と同じもの
const WARN_FLAGS = [
  '-Wall', '-Wextra', '-Wextra-tokens', '-Wdeprecated-declarations', '-Wdivision-by-zero', '-Wimplicit-function-declaration',
  '-Wimplicit-int', '-Wpointer-arith', '-Wwrite-strings', '-Wold-style-definition', '-Wmissing-noreturn', '-Wno-cast-function-type',
  '-Wno-long-long', '-Wno-missing-field-initializers', '-Wno-overlength-strings', '-Wno-tautological-compare', '-Wno-unused-parameter',
  '-Wno-unused-value', '-Wunused-variable', '-Wno-constant-logical-operand', '-Wno-parentheses-equality', '-Wno-self-assign',
  '-Wmisleading-indentation', '-Wshorten-64-to-32', '-Wundef',
];

// ブラウザでのコンパイルと、元の .so を作るときの共通フラグ（両方で同じにする）
export const COMPILE_FLAGS = [
  '-D_WASI_EMULATED_SIGNAL', '-D_WASI_EMULATED_MMAN', '-D_WASI_EMULATED_GETPID', '-D_WASI_EMULATED_PROCESS_CLOCKS',
  '-DRUBY_EXPORT', '-DPRISM_XALLOCATOR', '-fno-strict-overflow', '-fdeclspec', '-std=gnu23',
  '-fPIC', '-fvisibility=default', '-O1',
  // Ruby 本体の make と同じ警告を出す（コード生成には影響しない）
  ...WARN_FLAGS,
];

// build-pic ディレクトリから見たインクルードパス
export const INCLUDE_DIRS = ['.', '.ext/include/wasm32-wasi', '.ext/include', '../ruby/include', '../ruby', '../ruby/prism', '../ruby/enc/unicode/17.0.0'];

// 本体と一緒に読み込む共有ライブラリ（インスタンス化の順）
export const LIBS = ['libc.so', 'libwasi-emulated-mman.so', 'libwasi-emulated-signal.so', 'libwasi-emulated-getpid.so', 'libwasi-emulated-process-clocks.so'];

// 編集できるファイルをまとめる共有ライブラリ。optimize は asyncify のあとに -O1 をかけるか
//   個別のファイル（version.c・array.c 等）は 1 ファイル 1 .so・-O0 でコンパイルし、編集時のリンクと asyncify を最小化する
//   VM・パーサ・コンパイラは未最適化の bitcode を llvm-split で 8 分割してから、並列（かつ変更パートのみ）で -O1 と asyncify をかける
export const EDIT_LIBS = [
  { name: 'libruby-version.so', optimize: false },
  { name: 'libruby-array.so', optimize: false },
  { name: 'libruby-string.so', optimize: false, split: 8 },
  { name: 'libruby-numeric.so', optimize: false },
  { name: 'libruby-hash.so', optimize: false },
  { name: 'libruby-object.so', optimize: false },
  { name: 'libruby-range.so', optimize: false },
  { name: 'libruby-time.so', optimize: false },
  { name: 'libruby-proc.so', optimize: false },
  { name: 'libruby-class.so', optimize: false },
  { name: 'libruby-vm.so', optimize: true, split: 8, preOptimize: true },
  { name: 'libruby-prism.so', optimize: true, split: 8 },
  { name: 'libruby-compile.so', optimize: true, split: 8 },
];
/** make の並列実行の数（Makefile の MAKEFLAGS） */
export const JOBS = 4;
export const libOf = (e) => e.lib ?? EDIT_LIBS[0].name;
/** 共有ライブラリのファイル名（分けるなら libruby-vm.0.so …） */
export const libFiles = (l) => (l.split ? Array.from({ length: l.split }, (_, i) => l.name.replace(/\.so$/, `.${i}.so`)) : [l.name]);
/** そのソースを分割してコンパイルする数（分割しないなら 0） */
export const splitOf = (e) => EDIT_LIBS.find((l) => l.name === libOf(e))?.split ?? 0;
/** ソースから make が作るもの（分割するなら bitcode、しないなら .o）。配信もこれを obj/ に置く */
export const firstOutput = (e) => (splitOf(e) ? `out/${e.name}.bc` : `out/${e.name}.o`);
/** 単独でコンパイルするファイル（.o を作るもの） */
export const COMPILED = EDITABLE.filter((e) => !e.includedBy);
