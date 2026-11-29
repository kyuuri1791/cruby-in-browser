// 教材の中身。文章と課題はこのサイトのオリジナルです。
//
// 本文は Block の配列で書く。文中の `...` はインラインのコードとして表示する。
// 課題の確かめ方は RSpec の spec で書く（bin/rspec spec/<章番号>_spec.rb で実行する）。

export type Block =
  | { type: "p"; text: string }
  | { type: "code"; lang: "c" | "ruby" | "text"; code: string }
  | { type: "list"; items: string[] }
  | { type: "note"; text: string }
  /** 解答例の差分（diff -U3 の形。@@ の行・空白・+・- で始まる行） */
  | { type: "diff"; file: string; diff: string };

/** 参考文献（人が書いた解説やリファレンス）。title の後ろの括弧に、書いた人や載っている場所を入れる */
export type Ref = { title: string; url: string };

export type Lesson = {
  slug: string;
  title: string;
  /** 目次で、この章の前に出す部の見出し（部の最初の章にだけ書く） */
  part?: string;
  body?: Block[];
  /** 参考文献。手順の後、課題の上に並べる */
  refs?: Ref[];
  /** 手を動かす課題の説明 */
  task?: Block[];
  hints?: Block[];
  answer?: Block[];
  /** 課題を確かめる spec（spec/<章番号>_spec.rb として置く） */
  spec?: string;
};

/** 章の spec ファイルの場所 */
export const specPath = (slug: string) => {
  // 章番号だけで名前を付ける（spec/02_spec.rb）
  const n = lessons.findIndex((l) => l.slug === slug);
  return `spec/${String(n).padStart(2, "0")}_spec.rb`;
};

const p = (text: string): Block => ({ type: "p", text });
const c = (code: string): Block => ({ type: "code", lang: "c", code: code.trim() });
const rb = (code: string): Block => ({ type: "code", lang: "ruby", code: code.trim() });
const list = (...items: string[]): Block => ({ type: "list", items });
const note = (text: string): Block => ({ type: "note", text });
const diff = (file: string, text: string): Block => ({ type: "diff", file, diff: text.replace(/^\n+/, "").trimEnd() });
const spec = (code: string) => `${code.trim()}\n`;

export const lessons: Lesson[] = [
  {
    slug: "intro",
    title: "はじめに",
    body: [
      p("CRuby の C ソースコードを書き換え、ブラウザ上でビルドして実行できます。"),
      list(
        "エクスプローラーの `ruby/` と `build/` にある C ファイルを編集します",
        "`make` でビルドし、`./ruby main.rb` で実行します。`bin/rspec spec/…` で現在の課題の spec を実行できます",
      ),
      p("このサイトは、CRuby の内部動作を実際に動かしながら確かめるためのハンズオン環境です。詳しい仕組みの解説は省いているので、手順を試したら各章の参考文献もあわせて読んでみてください。"),
      p("課題では、パーサとコンパイラ、VM 命令とメソッド呼び出し、メソッドの定義と探索、オブジェクトの表現、ブロックを扱います。GC と JIT は対象外です。"),
      note("標準ライブラリと RSpec があらかじめ入っています。ページを再読み込みすると、編集内容はすべて元に戻ります。"),
    ],
  },
  {
    slug: "version",
    title: "ruby -v の表示",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。定数の参照先や定義の有無を確認してみてください。"),
      rb(`
p RUBY_VERSION.equal?(Ruby::VERSION)
p defined?(Ruby::COPYRIGHT)
p defined?(RUBY_COPYRIGHT)`),
      p("2. {{version.c:165|\"COPYRIGHT\"}} の行を削除して `make` し、手順 1 と同じコードを実行します。結果がどう変わるか確認します。"),
    ],
    refs: [
      { title: "(2) MRI ソースコードの構造（Ruby Hack Challenge）", url: "https://github.com/ko1/rubyhackchallenge/blob/master/JA/2_mri_structure.md" },
      { title: "rb_define_global_const（るりま）", url: "https://docs.ruby-lang.org/ja/latest/function/rb_define_global_const.html" },
    ],
    task: [
      p("`RUBY_DESCRIPTION` の先頭にある `ruby` を `myruby` に変更してください。"),
      rb(`
p RUBY_DESCRIPTION #=> "myruby 4.1.0dev (...) +PRISM [wasm32-wasi]"`),
    ],
    answer: [
      diff("ruby/version.c", `
@@ -86,7 +86,7 @@
 const int ruby_patchlevel = RUBY_PATCHLEVEL;
 const char ruby_api_version_name[] = RUBY_API_VERSION_NAME;
 const char ruby_description[] =
-    "ruby " RUBY_VERSION RUBY_PATCHLEVEL_STR " "
+    "myruby " RUBY_VERSION RUBY_PATCHLEVEL_STR " "
     "(" RUBY_RELEASE_DATETIME RUBY_REVISION_STR ") "
     "[" RUBY_PLATFORM "]";
 static const int ruby_description_opt_point =`),
    ],
    spec: spec(`
RSpec.describe "RUBY_DESCRIPTION" do
  it "myruby で始まる" do
    expect(RUBY_DESCRIPTION).to start_with("myruby ")
  end

  it "バージョンを含む" do
    expect(RUBY_DESCRIPTION).to include(RUBY_VERSION)
  end
end`),
  },
  {
    slug: "lexer",
    part: "第 1 部　p 1 + 2 が動くまで",
    title: "字句解析",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。それぞれの式がどのようなトークン列に分解されるかを確認します。"),
      rb(`
def lex(code)
  puts code
  Ruby::Prism.lex(code).value.each { |t, _| puts "  #{t.value.ljust(4)} #{t.type}" }
end
lex "p 1 + 2"
lex "p +2"
lex "x = 1; p x +2"
lex "p 1 ＋ 2"`),
      p("2. {{prism.c:11010|LEX(PM_TOKEN_PLUS);}} の `PM_TOKEN_PLUS` を `PM_TOKEN_MINUS` に書き換えて `make` します。その後、`main.rb` に次のコードを書いて実行し、`p 1 + 2` が何を出力するか確認します。"),
      rb(`
def lex(code)
  puts code
  Ruby::Prism.lex(code).value.each { |t, _| puts "  #{t.value.ljust(4)} #{t.type}" }
end
lex "p 1 + 2"
p 1 + 2`),
    ],
    refs: [
      { title: "Advent of Prism: Part 0 - Introduction（Kevin Newton）", url: "https://kddnewton.com/2023/11/30/advent-of-prism-part-0.html" },
      { title: "第 11 章「状態付きスキャナ」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/contextual.html" },
      { title: "Prism（Kevin Newton）", url: "https://kddnewton.com/2024/01/23/prism.html" },
    ],
    task: [
      p("全角の `＋` を、半角の `+` と同じ `PLUS` トークンとして認識されるようにしてください。"),
      rb(`
p Ruby::Prism.lex("1 ＋ 2").value.map { |t, _| t.type } #=> [:INTEGER, :PLUS, :INTEGER, :EOF]`),
    ],
    hints: [
      note("どの記号にも一致しなかった文字は、`parser_lex` の `switch` 文にある `default:` で識別子として読み込まれます。"),
      note("`＋` は UTF-8 で `EF BC 8B` の 3 バイトです。現在のトークンの先頭は `parser->current.start` で、次の条件で判定できます。この時点でトークンの末尾（`parser->current.end`）は 1 バイト目の次を指しています。"),
      c(`parser->end - parser->current.start >= 3 && (uint8_t) parser->current.start[0] == 0xEF && (uint8_t) parser->current.start[1] == 0xBC && (uint8_t) parser->current.start[2] == 0x8B`),
    ],
    answer: [
      diff("ruby/prism/prism.c", `
@@ -11370,6 +11370,11 @@ parser_lex(pm_parser_t *parser) {
                     LEX(lex_at_variable(parser));
 
                 default: {
+                    if (parser->end - parser->current.start >= 3 && (uint8_t) parser->current.start[0] == 0xEF && (uint8_t) parser->current.start[1] == 0xBC && (uint8_t) parser->current.start[2] == 0x8B) {
+                        parser->current.end += 2;
+                        lex_state_set(parser, PM_LEX_STATE_BEG);
+                        LEX(PM_TOKEN_PLUS);
+                    }
                     if (*parser->current.start != '_') {
                         size_t width = char_is_identifier_start(parser, parser->current.start, parser->end - parser->current.start);`),
    ],
    spec: spec(`
RSpec.describe "全角の ＋" do
  def types(code) = Ruby::Prism.lex(code).value.map { |t, _| t.type }

  it "PLUS トークンになる" do
    expect(types("1 ＋ 2")).to eq([:INTEGER, :PLUS, :INTEGER, :EOF])
  end

  it "前後に空白がなくても PLUS トークンになる" do
    expect(types("1＋2")).to eq([:INTEGER, :PLUS, :INTEGER, :EOF])
  end

  it "半角の + はそのまま" do
    expect(types("1 + 2")).to eq([:INTEGER, :PLUS, :INTEGER, :EOF])
  end
end`),
  },
  {
    slug: "parser",
    title: "構文解析",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。二項演算子がどのような構文木（AST）になるかを確認します。"),
      rb(`
pp Ruby::Prism.parse("p 1 + 2").value.statements.body[0]
pp Ruby::Prism.parse("10 - 1").value.statements.body[0]`),
      p("2. {{prism.c:2991|node->receiver = receiver;}}・{{prism.c:2995|pm_arguments_node_arguments_append(parser->arena, arguments, argument);}} で `receiver` と `argument` を次のように入れ替え、`make` します。続けて `main.rb` に下のコードを書いて実行し、構文木と実行結果がどう変わるか確認します。"),
      c(`
node->receiver = argument;
pm_arguments_node_arguments_append(parser->arena, arguments, receiver);`),
      rb(`
def text(node) = node.type == :integer_node ? node.value.to_s : node.slice
def tree(code)
  call = Ruby::Prism.parse(code).value.statements.body[0]
  puts code
  puts "  #{call.name} の呼び出し"
  puts "  ├ receiver:  #{call.receiver ? text(call.receiver) : "（なし）"}"
  puts "  └ arguments: #{call.arguments.arguments.map { |n| text(n) }.join(", ")}"
end
tree "10 - 1"
tree "10.-(1)"
p 10 - 1
p 10.-(1)
p "a" + "b"`),
      note("パーサを壊すと、`pp` が内部で読み込む Prism の Ruby ライブラリまで正しくパースできなくなります。そのため、ここでは `receiver` と `arguments` を直接取り出して表示します。"),
    ],
    refs: [
      { title: "Advent of Prism: Part 13 - Calls (part 1)（Kevin Newton）", url: "https://kddnewton.com/2023/12/13/advent-of-prism-part-13.html" },
      { title: "Advent of Prism: Part 1 - Literals（Kevin Newton）", url: "https://kddnewton.com/2023/12/01/advent-of-prism-part-1.html" },
      { title: "第 10 章「パーサ」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/parser.html" },
      { title: "Parsing: How Ruby Understands Your Code（Pat Shaughnessy）", url: "https://patshaughnessy.net/2025/10/27/parsing-how-ruby-understands-your-code" },
    ],
    task: [
      p("前の章で対応した全角の `＋` を、`+` と同じメソッド呼び出しとしてパースされるようにしてください。"),
      rb(`
p 1 ＋ 2 #=> 3
p Ruby::Prism.parse("1 ＋ 2").value.statements.body[0].name #=> :+`),
    ],
    hints: [
      note("前の章の課題での変更も必要です。前の章の手順 2 で、トークンを `MINUS` に変えても `p 1 + 2` が 3 になったのはなぜかを考えてみてください。"),
    ],
    answer: [
      p("前の章の解答例の変更に加えて、次の箇所も変更します。"),
      diff("ruby/prism/prism.c", `
@@ -2995,7 +2995,11 @@ pm_call_node_binary_create(pm_parser_t *
     pm_arguments_node_arguments_append(parser->arena, arguments, argument);
     node->arguments = arguments;
 
-    node->name = pm_parser_constant_id_token(parser, operator);
+    if (operator->type == PM_TOKEN_PLUS && operator->end - operator->start == 3) {
+        node->name = pm_parser_constant_id_constant(parser, "+", 1);
+    } else {
+        node->name = pm_parser_constant_id_token(parser, operator);
+    }
     return node;
 }`),
    ],
    spec: spec(`
RSpec.describe "全角の ＋ の呼び出し" do
  it "+ のメソッド呼び出しになる" do
    expect(Ruby::Prism.parse("1 ＋ 2").value.statements.body[0].name).to eq(:+)
  end

  it "足し算になる" do
    expect(eval("1 ＋ 2")).to eq(3)
  end

  it "opt_plus 命令にコンパイルされる" do
    insns = RubyVM::InstructionSequence.compile("x = 1; x ＋ 2").to_a.last.grep(Array).map(&:first)
    expect(insns).to include(:opt_plus)
  end
end`),
  },
  {
    slug: "p-compile",
    title: "コンパイラ",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。構文木と、そこから生成されるバイトコード（命令列）を見比べてみます。"),
      rb(`
pp Ruby::Prism.parse("p 1 + 2").value
puts RubyVM::InstructionSequence.compile("p 1 + 2").disasm`),
      p("2. {{prism_compile.c:9740|PUSH_INSN1(ret, location, putobject, operand);}} の直前に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、どの結果が変わるか確認します。"),
      c(`if (operand == INT2FIX(2)) operand = INT2FIX(20);`),
      rb(`
p 1 + 2
p eval("1 + 2")
p "1 + 2"
p [2].size`),
      p("3. `main.rb` に次のコードを書いて実行します。続いて {{prism_compile.c:7565|if (pm_opt_str_freeze_p(iseq, node)) {}} の条件式を `if (0) {` に書き換えて `make` し、もう一度実行します。命令列がどう変わるか確認します。"),
      rb(`puts RubyVM::InstructionSequence.compile('"a".freeze').disasm`),
    ],
    refs: [
      { title: "Prism（Kevin Newton）", url: "https://kddnewton.com/2024/01/23/prism.html" },
      { title: "Advent of Prism: Part 1 - Literals（Kevin Newton）", url: "https://kddnewton.com/2023/12/01/advent-of-prism-part-1.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("コンパイラで、整数リテラルどうしの `1 + 2` を `putobject 4` としてコンパイルしてください。"),
      rb(`
p 1 + 2         #=> 4
x = 1
p x + 2         #=> 3
p 1.send(:+, 2) #=> 3`),
    ],
    hints: [
      note("手順 3 で書き換えた `switch (method_id)` に、`+`（`idPLUS`）の `case` を追加します。"),
      note("`node->receiver` と `node->arguments->arguments.nodes[0]` が `+` の左右のノードです。整数リテラルのノード種別は `PM_INTEGER_NODE` で、値は `parse_integer` で取得できます。"),
    ],
    answer: [
      diff("ruby/prism_compile.c", `
@@ -7571,6 +7571,15 @@ pm_compile_call_node(rb_iseq_t *iseq, co
         }
         break;
       }
+      case idPLUS: {
+        const pm_node_t *arg = node->arguments && node->arguments->arguments.size == 1 ? node->arguments->arguments.nodes[0] : NULL;
+        if (node->receiver && PM_NODE_TYPE_P(node->receiver, PM_INTEGER_NODE) && arg && PM_NODE_TYPE_P(arg, PM_INTEGER_NODE) &&
+            parse_integer((const pm_integer_node_t *) node->receiver) == INT2FIX(1) && parse_integer((const pm_integer_node_t *) arg) == INT2FIX(2)) {
+            if (!popped) PUSH_INSN1(ret, location, putobject, INT2FIX(4));
+            return;
+        }
+        break;
+      }
     }
 
     if (PM_NODE_FLAG_P(node, PM_CALL_NODE_FLAGS_ATTRIBUTE_WRITE) && !popped) {`),
    ],
    spec: spec(`
RSpec.describe "コンパイラで 1 + 2 を 4 にする" do
  it "1 + 2 は 4" do
    expect(eval("1 + 2")).to eq(4)
  end

  it "putobject 4 にコンパイルされる" do
    insns = RubyVM::InstructionSequence.compile("1 + 2").to_a.last.grep(Array)
    expect(insns).to eq([[:putobject, 4], [:leave]])
  end

  it "変数の足し算は変わらない" do
    expect(eval("x = 1; x + 2")).to eq(3)
  end

  it "send で呼んだときは変わらない" do
    expect(eval("1.send(:+, 2)")).to eq(3)
  end
end`),
  },
  {
    slug: "p-vm",
    title: "VM",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`+` がどの VM 命令にコンパイルされるかを確認します。"),
      rb(`puts RubyVM::InstructionSequence.compile("p 1 + 2").disasm`),
      p("2. {{vm_insnhelper.c:7064|return rb_fix_plus_fix(recv, obj);}} の直前に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、どの式で出力されるか確認します。"),
      c(`fprintf(stderr, "fast path\\n");`),
      rb(`
p 1 + 2
p 1.send(:+, 2)
p "a" + "b"`),
    ],
    refs: [
      { title: "Advent of YARV: Part 0 - Introduction（Kevin Newton）", url: "https://kddnewton.com/2022/11/30/advent-of-yarv-part-0.html" },
      { title: "Advent of YARV: Part 1 - Pushing onto the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/01/advent-of-yarv-part-1.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("`vm_opt_plus` で、整数の 1 と 2 を足したときだけ 4 を返すようにしてください。"),
      rb(`
x = 1
y = 2
p x + y         #=> 4
p 1 + 2         #=> 4
p x.send(:+, y) #=> 3`),
    ],
    hints: [note("整数の 1 は `INT2FIX(1)` です。`VALUE` どうしは `==` で比較できます。")],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -7061,6 +7061,7 @@ vm_opt_plus(VALUE recv, VALUE obj)
 {
     if (FIXNUM_2_P(recv, obj) &&
         OP_UNREDEFINED_P(PLUS, INTEGER)) {
+        if (recv == INT2FIX(1) && obj == INT2FIX(2)) return INT2FIX(4);
         return rb_fix_plus_fix(recv, obj);
     }
     else if (FLONUM_2_P(recv, obj) &&`),
    ],
    spec: spec(`
RSpec.describe "VM で 1 + 2 を 4 にする" do
  let(:one) { 1 }
  let(:two) { 2 }

  it "変数の 1 と 2 を足すと 4" do
    x = one
    y = two
    expect(x + y).to eq(4)
  end

  it "リテラルの 1 + 2 も 4" do
    expect(eval("1 + 2")).to eq(4)
  end

  it "2 + 1 は 3 のまま" do
    x = two
    y = one
    expect(x + y).to eq(3)
  end

  it "send で呼んだときは変わらない" do
    expect(one.send(:+, two)).to eq(3)
  end
end`),
  },
  {
    slug: "p-call",
    title: "C の関数",
    body: [
      p("1. {{vm_insnhelper.c:3936|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、`cfunc +` がどちらの式で出力されるか確認します。"),
      c(`if (me->def->original_id == idPLUS) fprintf(stderr, "cfunc +\\n");`),
      rb(`
p 1 + 2
p 1.send(:+, 2)`),
      p("2. 手順 1 で追加した行を元に戻し、{{numeric.c:6557|rb_define_method(rb_cInteger, \"+\", rb_int_plus, 1);}} の行を削除して `make` します。手順 1 と同じコードを実行すると何が起きるか確認します。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 6 - Calling methods (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/06/advent-of-yarv-part-6.html" },
      { title: "(3) 演習：メソッドの追加（Ruby Hack Challenge）", url: "https://github.com/ko1/rubyhackchallenge/blob/master/JA/3_practice.md" },
      { title: "第 15 章「メソッド」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/method.html" },
    ],
    task: [
      p("`Integer#+` を実装している C 関数で、1 と 2 を足したときだけ 4 を返すようにしてください。"),
      rb(`
p 1.send(:+, 2) #=> 4
p 1 + 2         #=> 3`),
    ],
    hints: [note("`numeric.c` の `Init_Numeric` で `\"+\"` を登録している箇所から、対応する C 関数を探してください。")],
    answer: [
      diff("ruby/numeric.c", `
@@ -4202,6 +4202,7 @@ rb_fix_plus(VALUE x, VALUE y)
 VALUE
 rb_int_plus(VALUE x, VALUE y)
 {
+    if (x == INT2FIX(1) && y == INT2FIX(2)) return INT2FIX(4);
     if (FIXNUM_P(x)) {
         return fix_plus(x, y);
     }`),
    ],
    spec: spec(`
RSpec.describe "Integer#+ の C の関数で 1 + 2 を 4 にする" do
  let(:one) { 1 }
  let(:two) { 2 }

  it "send で呼ぶと 4" do
    expect(one.send(:+, two)).to eq(4)
  end

  it "+ で書くと 3 のまま" do
    x = one
    y = two
    expect(x + y).to eq(3)
  end

  it "2 + 1 は send でも 3" do
    expect(two.send(:+, one)).to eq(3)
  end
end`),
  },
  {
    slug: "keyword",
    part: "第 2 部　深掘り",
    title: "予約語と字句の状態",
    body: [
      p("ここからのテーマ：同じ文字列が、なぜ異なるトークンや構文木になるのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。同じ `+2` でも、文脈によってトークンの区切り方がどう変わるかを確認します。"),
      rb(`
def lex(code)
  puts code
  Ruby::Prism.lex(code).value.each { |t, _| puts "  #{t.value.ljust(4)} #{t.type}" }
end
lex "p +2"
lex "x = 1; p x +2"`),
      p("2. `p +2` は `p(+2)`（`+2` を引数として `p` を呼ぶ式）として解釈されます。{{prism.c:10991|PM_WARN_AMBIGUOUS_FIRST_ARGUMENT_PLUS), true) : false)}} の `lex_state_spcarg_p` の判定により、`+2` が 1 つの数値トークンになります（引数を書ける状態で直前に空白があり、直後に空白がない場合）。"),
      p("この三項演算子全体を `false` に書き換えて `make` し、次のコードを実行します。`+` のトークンと `p +2` の実行結果がどう変わるか確認します。"),
      rb(`
def lex(code)
  puts code
  Ruby::Prism.lex(code).value.each { |t, _| puts "  #{t.value.ljust(4)} #{t.type}" }
end
lex "p +2"
p +2`),
      p("3. 手順 2 の変更を元に戻して `make` し直し、次のコードを実行します。2 つの `if` でトークン種別がどう違うか確認します。"),
      rb(`
def lex(code)
  puts code
  Ruby::Prism.lex(code).value.each { |t, _| puts "  #{t.value.ljust(4)} #{t.type}" }
end
lex "if x then 1 end"
lex "1 if x"`),
    ],
    refs: [
      { title: "第 11 章「状態付きスキャナ」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/contextual.html" },
      { title: "Advent of Prism: Part 7 - Control-flow（Kevin Newton）", url: "https://kddnewton.com/2023/12/07/advent-of-prism-part-7.html" },
      { title: "Prism（Kevin Newton）", url: "https://kddnewton.com/2024/01/23/prism.html" },
    ],
    task: [
      p("キーワード `もし` を `if` と同じ予約語として使えるようにしてください。"),
      rb(`
p(もし true then :true else :false end) #=> :true
p :ok もし true                         #=> :ok`),
    ],
    hints: [
      note("予約語は `pm_keyword_find` でテーブルから検索しています。"),
      note("通常の `if` と後置 `if` の区別は、`lex_identifier` が `previous_lex_state` を見て判定しています。`もし` に対して `if` のエントリを返せば、この区別もそのまま機能します。"),
    ],
    answer: [
      diff("ruby/prism/prism.c", `
@@ -8559,6 +8559,7 @@
 static PRISM_INLINE const pm_keyword_t *
 pm_keyword_find(const uint8_t *start, const uint8_t *end) {
     ptrdiff_t width = end - start;
+    if (width == 6 && memcmp(start, "もし", 6) == 0) return pm_keyword_find((const uint8_t *) "if", (const uint8_t *) "if" + 2);
     if (width < 2 || width > PM_KEYWORD_LENGTH_MAXIMUM) return NULL;
 
     size_t uwidth = (size_t) width;`),
    ],
    spec: spec(`
RSpec.describe "予約語の もし" do
  def types(code) = Ruby::Prism.lex(code).value.map { |t, _| t.type }

  it "文の頭では KEYWORD_IF になる" do
    expect(types("もし x then 1 end").first).to eq(:KEYWORD_IF)
    expect(eval("もし true then :true else :false end")).to eq(:true)
  end

  it "後ろに置くと KEYWORD_IF_MODIFIER になる" do
    expect(types("1 もし x")[1]).to eq(:KEYWORD_IF_MODIFIER)
    expect(eval(":ok もし true")).to eq(:ok)
  end

  it "もしも は識別子のまま" do
    expect(eval("もしも = 1; もしも")).to eq(1)
  end
end`),
  },
  {
    slug: "numeric-suffix",
    title: "数値リテラル",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。サフィックスの付いた数値リテラルがどのようなトークンになるかを確認します。"),
      rb(`
p Ruby::Prism.lex("1_000 0x10 3r 2i").value.map { |t, _| t.type }`),
      p("2. 多くの 10 進整数リテラルは、字句解析の途中で {{prism.c:8247|value = value * 10 + (uint64_t) (c - '0');}} が 1 桁ずつ数値に変換しています。この行を `value = value * 10;` に書き換えて `make` し、次のコードを実行します。どれが変わり、どれが変わらないか確認します。"),
      rb(`
p 12
p 1_2
p 0x12
p 12.5
p 12345678901234567890`),
    ],
    refs: [
      { title: "Advent of Prism: Part 1 - Literals（Kevin Newton）", url: "https://kddnewton.com/2023/12/01/advent-of-prism-part-1.html" },
      { title: "リテラル（るりま）", url: "https://docs.ruby-lang.org/ja/latest/doc/spec=2fliteral.html" },
    ],
    task: [
      p("整数リテラルの後ろに `k` を付けたとき、1000 倍の値として評価されるようにしてください。"),
      rb(`
p 3k      #=> 3000
p 12k + 1 #=> 12001`),
    ],
    hints: [
      note("手順 2 で見たとおり、多くの 10 進整数リテラルは字句解析の段階で値まで計算しています（`parser->integer.value`）。この値は、`pm_integer_node_create` で `parser->integer.start == token->start` が成り立つときに使われます。"),
      note("`r` や `i` のサフィックスは、`lex_numeric` の中で `match(parser, 'r')` のように読み取っています。"),
    ],
    answer: [
      diff("ruby/prism/prism.c", `
@@ -8306,6 +8306,9 @@
     if (parser->current.end < parser->end) {
         bool seen_e = false;
         type = lex_numeric_prefix(parser, &seen_e);
+        if (type == PM_TOKEN_INTEGER && parser->integer.start == parser->current.start && match(parser, 'k')) {
+            parser->integer.value *= 1000;
+        }
 
         const uint8_t *end = parser->current.end;
         pm_token_type_t suffix_type = type;`),
    ],
    spec: spec(`
RSpec.describe "整数の k" do
  it "1000 倍になる" do
    expect(eval("3k")).to eq(3000)
    expect(eval("12k + 1")).to eq(12001)
  end

  it "1 つの INTEGER トークンになる" do
    expect(Ruby::Prism.lex("3k").value.map { |t, _| t.type }).to eq([:INTEGER, :EOF])
  end

  it "k のない整数は変わらない" do
    expect(eval("3")).to eq(3)
  end
end`),
  },
  {
    slug: "precedence",
    title: "演算子の優先順位",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。各演算子がどの順序で結合され、どのような構文木になるかを確認します。"),
      rb(`
def tree(n) = n.type == :call_node && n.arguments ? "(#{tree(n.receiver)} #{n.name} #{tree(n.arguments.arguments[0])})" : n.slice
p tree(Ruby::Prism.parse("1 + 2 * 3").value.statements.body[0])
p tree(Ruby::Prism.parse("1 - 2 - 3").value.statements.body[0])
p tree(Ruby::Prism.parse("2 ** 3 ** 2").value.statements.body[0])`),
      p("2. `+` の結合の強さ（優先順位）は {{prism.c:12785|[PM_TOKEN_PLUS] = LEFT_ASSOCIATIVE(PM_BINDING_POWER_TERM),}} で定義されています。`PM_BINDING_POWER_TERM` を `*` と同じ `PM_BINDING_POWER_FACTOR` に変更して `make` し、次のコードを実行します。どの結果が変わるか確認します。"),
      rb(`
p 1 + 2 * 3
p 2 * 3 + 1
p 1 - 2 * 3`),
    ],
    refs: [
      { title: "Pratt Parsers: Expression Parsing Made Easy（Bob Nystrom）", url: "https://journal.stuffwithstuff.com/2011/03/19/pratt-parsers-expression-parsing-made-easy/" },
      { title: "演算子式（るりま）", url: "https://docs.ruby-lang.org/ja/latest/doc/spec=2foperator.html" },
      { title: "第 10 章「パーサ」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/parser.html" },
    ],
    task: [
      p("`**` を、`*` と同じ優先順位かつ左結合に変更してください。"),
      rb(`
p 2 ** 3 ** 2 #=> 64（(2 ** 3) ** 2）
p 2 * 3 ** 2  #=> 36（(2 * 3) ** 2）
p 1 + 2 ** 2  #=> 5`),
    ],
    hints: [note("`pm_binding_powers` にある `LEFT_ASSOCIATIVE` と `RIGHT_ASSOCIATIVE` の定義を見比べてみてください。")],
    answer: [
      diff("ruby/prism/prism.c", `
@@ -12795,7 +12795,7 @@
     [PM_TOKEN_UMINUS_NUM] = { PM_BINDING_POWER_UMINUS, PM_BINDING_POWER_MAX, false, false },
 
     // **
-    [PM_TOKEN_STAR_STAR] = RIGHT_ASSOCIATIVE(PM_BINDING_POWER_EXPONENT),
+    [PM_TOKEN_STAR_STAR] = LEFT_ASSOCIATIVE(PM_BINDING_POWER_FACTOR),
     [PM_TOKEN_USTAR_STAR] = RIGHT_ASSOCIATIVE_UNARY(PM_BINDING_POWER_UNARY),
 
     // ! ~ +@`),
    ],
    spec: spec(`
RSpec.describe "** の優先順位" do
  it "左結合になる" do
    expect(eval("2 ** 3 ** 2")).to eq(64)
  end

  it "* と同じ優先順位になる" do
    expect(eval("2 * 3 ** 2")).to eq(36)
    expect(eval("2 ** 3 * 2")).to eq(16)
  end

  it "+ よりは先に計算する" do
    expect(eval("1 + 2 ** 2")).to eq(5)
  end
end`),
  },
  {
    slug: "var-or-call",
    title: "変数か、メソッド呼び出しか",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。同じ `foo` が、どのような書き方のときにローカル変数として解釈されるかを確認します。"),
      rb(`
def kind(code) = puts "#{code.ljust(22)} #{Ruby::Prism.parse(code).value.statements.body.last.type}"
kind "foo"
kind "foo()"
kind "self.foo"
kind "foo = 1; foo"
kind "foo = 1 if false; foo"
foo = 1 if false
p foo`),
      p("2. `main.rb` に次のコードを書いて実行します。ローカル変数として代入していない `it` が、ブロックの中でどう解釈されるかを確認します。"),
      rb(`p Ruby::Prism.parse("[1].map { it }").value.statements.body[0].block.body.body[0].type`),
      p("3. 識別子をローカル変数として扱うかは `parse_variable` が判定しています。その中で、名前が `it` かどうかを {{prism.c:16772|pm_token_is_it(parser->previous.start, parser->previous.end)) {}} で調べています。この行を `} else if (0) {` に書き換えて `make` します。"),
      p("続けて次のコードを実行し、`it` の解釈がどう変わったか確認します。"),
      rb(`
p [1, 2].map { |x| x * 2 }
p [1, 2].map { it * 2 }`),
    ],
    refs: [
      { title: "Advent of Prism: Part 3 - Reads（Kevin Newton）", url: "https://kddnewton.com/2023/12/03/advent-of-prism-part-3.html" },
      { title: "Advent of Prism: Part 17 - Scopes（Kevin Newton）", url: "https://kddnewton.com/2023/12/17/advent-of-prism-part-17.html" },
      { title: "第 12 章「構文木の構築」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/syntree.html" },
    ],
    task: [
      p("ブロックの中で `that` を `it` と同じ暗黙のパラメータとして使えるようにしてください。"),
      rb(`
p [1, 2].map { that * 2 } #=> [2, 4]
that = 5
p that                    #=> 5`),
    ],
    hints: [note("手順 3 で書き換えた行が、名前が `it` かどうかをどの関数で判定しているか確認してみてください。")],
    answer: [
      diff("ruby/prism/prism.c", `
@@ -5466,7 +5466,8 @@
  */
 static PRISM_INLINE bool
 pm_token_is_it(const uint8_t *start, const uint8_t *end) {
-    return (end - start == 2) && (start[0] == 'i') && (start[1] == 't');
+    return ((end - start == 2) && (start[0] == 'i') && (start[1] == 't')) ||
+           ((end - start == 4) && memcmp(start, "that", 4) == 0);
 }
 
 /**`),
    ],
    spec: spec(`
RSpec.describe "ブロックの that" do
  it "it と同じく、ブロックの引数になる" do
    expect(eval("[1, 2].map { that * 2 }")).to eq([2, 4])
  end

  it "代入したローカル変数の that はそのまま" do
    expect(eval("that = 5; that")).to eq(5)
  end

  it "ブロックの外ではメソッド呼び出しのまま" do
    expect { eval("that") }.to raise_error(NameError)
  end
end`),
  },
  {
    slug: "constant-fold",
    title: "定数畳み込み",
    body: [
      p("ここからのテーマ：同じようなコードが、なぜ異なる命令列にコンパイルされるのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。`1 + 2` がコンパイル時に計算されているかどうかを確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("1 + 2").disasm
puts RubyVM::InstructionSequence.compile('"a".freeze').disasm`),
      p("2. `main.rb` に次のコードを書いて実行し、`1 + 2` の結果がどうなるか確認します。"),
      rb(`
class Integer
  def +(other) = 42
end
p 1 + 2`),
      note("`Integer#+` は実行時に再定義できます。そのため、コンパイラが `1 + 2` を事前に計算してよいのか考えてみてください。"),
    ],
    refs: [
      { title: "Prism（Kevin Newton）", url: "https://kddnewton.com/2024/01/23/prism.html" },
      { title: "Advent of Prism: Part 1 - Literals（Kevin Newton）", url: "https://kddnewton.com/2023/12/01/advent-of-prism-part-1.html" },
      { title: "Advent of Prism: Part 13 - Calls (part 1)（Kevin Newton）", url: "https://kddnewton.com/2023/12/13/advent-of-prism-part-13.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("整数リテラルどうしの `+` をコンパイル時に計算し、`putobject` 命令 1 つで出力するようにしてください。"),
      rb(`
puts RubyVM::InstructionSequence.compile("1 + 2").disasm
# 0000 putobject                              3
# 0002 leave
x = 1
p x + 2 #=> 3（opt_plus のまま）`),
      p("実装できたら、手順 2 のコードをもう一度実行して結果が変わるか確認してみてください。"),
    ],
    hints: [
      note("手順 1 の `opt_str_freeze` を生成しているのは、`pm_compile_call_node` の `switch (method_id)` です。"),
      note("Ruby の整数どうしの加算は `rb_int_plus(a, b)` で行えます。"),
    ],
    answer: [
      diff("ruby/prism_compile.c", `
@@ -7571,6 +7571,16 @@ pm_compile_call_node(rb_iseq_t *iseq, co
         }
         break;
       }
+      case idPLUS: {
+        const pm_node_t *arg = node->arguments && node->arguments->arguments.size == 1 ? node->arguments->arguments.nodes[0] : NULL;
+        if (node->receiver && PM_NODE_TYPE_P(node->receiver, PM_INTEGER_NODE) && arg && PM_NODE_TYPE_P(arg, PM_INTEGER_NODE) && node->block == NULL) {
+            VALUE sum = rb_int_plus(parse_integer((const pm_integer_node_t *) node->receiver), parse_integer((const pm_integer_node_t *) arg));
+            if (!SPECIAL_CONST_P(sum)) RB_OBJ_SET_SHAREABLE(sum);
+            if (!popped) PUSH_INSN1(ret, location, putobject, sum);
+            return;
+        }
+        break;
+      }
     }
 
     if (PM_NODE_FLAG_P(node, PM_CALL_NODE_FLAGS_ATTRIBUTE_WRITE) && !popped) {`),
    ],
    spec: spec(`
RSpec.describe "整数リテラルどうしの +" do
  def insns(code) = RubyVM::InstructionSequence.compile(code).to_a.last.grep(Array).map(&:first)

  it "putobject 1 つにする" do
    expect(insns("1 + 2")).to eq([:putobject, :leave])
  end

  it "計算した値になる" do
    expect(eval("1 + 2")).to eq(3)
  end

  it "Fixnum に収まらない値でも畳み込む" do
    expect(insns("#{2**64} + 1")).to eq([:putobject, :leave])
    expect(eval("#{2**64} + 1")).to eq(2**64 + 1)
  end

  it "変数を含む式は畳み込まない" do
    expect(insns("x = 1; x + 2")).to include(:opt_plus)
  end
end`),
  },
  {
    slug: "branch-nil",
    title: "条件分岐のコンパイル",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。条件式の書き方によって、分岐前の命令列がどう変わるかを確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("x = 1; x ? :true : :false").disasm
puts RubyVM::InstructionSequence.compile("x = 1; !x ? :true : :false").disasm
puts RubyVM::InstructionSequence.compile("x = 1; x.nil? ? :nil : :not_nil").disasm`),
      p("2. 条件分岐の命令は `pm_compile_branch_condition` が生成しており、末尾の {{prism_compile.c:1114|PUSH_INSNL(ret, location, branchunless, else_label);}} で `branchunless` を出力しています。同じ関数の `switch` 文を読み、`&&` や `||` がどのように分岐命令へ変換されているか確認します。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 14 - Branching（Kevin Newton）", url: "https://kddnewton.com/2022/12/14/advent-of-yarv-part-14.html" },
      { title: "Advent of Prism: Part 7 - Control-flow（Kevin Newton）", url: "https://kddnewton.com/2023/12/07/advent-of-prism-part-7.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("条件式が `x.nil?` のときは、`opt_nil_p` を使わずに `branchnil` 命令で分岐するようにしてください。"),
      rb(`
puts RubyVM::InstructionSequence.compile("x = nil; x.nil? ? :nil : :not_nil").disasm
# 0003 getlocal_WC_0    x@0
# 0005 branchnil        9
# …
x = nil
p(x.nil? ? :nil : :not_nil) #=> :nil`),
    ],
    hints: [
      note("`pm_compile_branch_condition` に `PM_CALL_NODE` 用の処理を追加します。`branchnil` はスタックトップの値が `nil` のときにジャンプする命令です。"),
      note("メソッド名は `scope_node->constants[pm_constant_id_index(call->name)]` で ID に変換できます。`nil?` に対応する ID は `idNilP` です。"),
    ],
    answer: [
      diff("ruby/prism_compile.c", `
@@ -1048,6 +1048,16 @@
     const pm_node_location_t location = PM_NODE_START_LOCATION(cond);
 
 again:
+    if (PM_NODE_TYPE_P(cond, PM_CALL_NODE)) {
+        const pm_call_node_t *call = (const pm_call_node_t *) cond;
+        if (call->receiver && !call->arguments && !call->block && scope_node->constants[pm_constant_id_index(call->name)] == idNilP) {
+            pm_compile_node(iseq, call->receiver, ret, false, scope_node);
+            PUSH_INSNL(ret, location, branchnil, then_label);
+            PUSH_INSNL(ret, location, jump, else_label);
+            return;
+        }
+    }
+
     switch (PM_NODE_TYPE(cond)) {
       case PM_AND_NODE: {
         const pm_and_node_t *cast = (const pm_and_node_t *) cond;`),
    ],
    spec: spec(`
RSpec.describe "x.nil? の分岐" do
  def insns(code) = RubyVM::InstructionSequence.compile(code).to_a.last.grep(Array).map(&:first)

  it "branchnil で分岐する" do
    expect(insns("x = nil; x.nil? ? :nil : :not_nil")).to include(:branchnil)
    expect(insns("x = nil; x.nil? ? :nil : :not_nil")).not_to include(:opt_nil_p)
  end

  it "結果は変わらない" do
    expect(eval("x = nil; x.nil? ? :nil : :not_nil")).to eq(:nil)
    expect(eval("x = 1; x.nil? ? :nil : :not_nil")).to eq(:not_nil)
    expect(eval("x = false; x.nil? ? :nil : :not_nil")).to eq(:not_nil)
  end

  it "条件でない x.nil? はそのまま" do
    expect(insns("x = nil; x.nil?")).to include(:opt_nil_p)
  end
end`),
  },
  {
    slug: "stack-depth",
    title: "VM のスタック",
    body: [
      p("ここからのテーマ：値や変数は、実行中にどこへ置かれているのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。命令を 1 つずつ追いながら、スタックに積まれている値を書き出してみてください。`newarray 3` の直前には、値がいくつ積まれているでしょうか。"),
      rb(`puts RubyVM::InstructionSequence.compile("a = 1; b = 2; p [a, b, a + b]").disasm`),
      note("`putself` は `p` のレシーバ（`self`）をスタックに積みます。`setlocal` はスタックから値を取り出し、ローカル変数領域に格納します。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 1 - Pushing onto the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/01/advent-of-yarv-part-1.html" },
      { title: "Advent of YARV: Part 2 - Manipulating the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/02/advent-of-yarv-part-2.html" },
      { title: "YARV’s Internal Stack and Your Ruby Stack（Pat Shaughnessy）", url: "https://patshaughnessy.net/2025/11/10/yarvs-internal-stack-and-your-ruby-stack" },
      { title: "Ruby VM Stack and Frame Layout（Ruby 公式ドキュメント）", url: "https://docs.ruby-lang.org/en/master/contributing/vm_stack_and_frames_md.html" },
    ],
    task: [
      p("呼び出し元のフレームでスタックに積まれている値の個数を返す `RubyVM.stack_depth` を実装してください（ローカル変数は数えません）。"),
      rb(`
x = [1, 2, RubyVM.stack_depth]
p x    #=> [1, 2, 2]
y = 1 + RubyVM.stack_depth
p y    #=> 2
def f(a, b) = RubyVM.stack_depth
p f(1, 2) #=> 0`),
    ],
    hints: [
      note("C 関数の中では、`GET_EC()->cfp` がその関数自身のフレームを指します。`RUBY_VM_PREVIOUS_CONTROL_FRAME` を使うと、呼び出し元のフレームを取得できます。"),
      note("フレームの `sp` がスタックの先頭を指します。ローカル変数領域の直後（スタックの底）は `vm_base_ptr(cfp)` で取得できます。"),
    ],
    answer: [
      diff("ruby/vm.c", `
@@ -710,6 +710,13 @@
 
 #include "vm_exec.c"
 
+static VALUE
+vm_stack_depth(VALUE self)
+{
+    const rb_control_frame_t *cfp = RUBY_VM_PREVIOUS_CONTROL_FRAME(GET_EC()->cfp);
+    return LONG2NUM(cfp->sp - vm_base_ptr(cfp));
+}
+
 #include "vm_method.c"
 #include "vm_eval.c"
 
@@ -4779,6 +4786,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "stack_depth", vm_stack_depth, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".stack_depth" do
    it "配列の要素として積んだ値を数える" do
      x = [1, 2, RubyVM.stack_depth]
      expect(x).to eq([1, 2, 2])
    end

    it "+ の左の値を数える" do
      y = 1 + RubyVM.stack_depth
      expect(y).to eq(2)
    end

    it "ローカル変数は数えない" do
      a = 1
      b = 2
      z = [RubyVM.stack_depth]
      expect(z).to eq([0])
    end
  end
end`),
  },
  {
    slug: "putobject",
    title: "putobject 命令",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`5` と `1` をそれぞれどの命令でスタックに積んでいるか確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("p 5").disasm
puts RubyVM::InstructionSequence.compile("p 1").disasm`),
      p("2. `putobject` 命令が積む値は {{vm.inc:869|VALUE val = (VALUE)GET_OPERAND(1);}} で取り出しています。この行の直後に次の 1 行を追加して `make` し、下のコードを実行してどれが 500 になるか確認します。"),
      c(`if (val == INT2FIX(5)) val = INT2FIX(500);`),
      rb(`
p 5
x = 5
p x
p 2 + 3
p [5, 5]
p 1`),
      p("3. `main.rb` に次のコードを書いて実行します。手順 2 で 500 にならなかった値が、どの命令で積まれているか確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("p 2 + 3").disasm
puts RubyVM::InstructionSequence.compile("p [5, 5]").disasm`),
      note("`build/vm.inc` は、命令定義ファイル（`insns.def`）から Ruby のビルド時に生成されたファイルです。既存の命令の中身は書き換えられますが、新しい命令は追加できません。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 1 - Pushing onto the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/01/advent-of-yarv-part-1.html" },
      { title: "Advent of YARV: Part 4 - Creating objects from the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/04/advent-of-yarv-part-4.html" },
      { title: "YARV’s Internal Stack and Your Ruby Stack（Pat Shaughnessy）", url: "https://patshaughnessy.net/2025/11/10/yarvs-internal-stack-and-your-ruby-stack" },
    ],
    task: [
      p("ブロックの実行中に `putobject` が積んだ値を、順に配列で返す `RubyVM.putobjects` を実装してください。"),
      rb(`
p RubyVM.putobjects { x = 5; y = :a } #=> [5, :a]
p RubyVM.putobjects { x = 0; y = 1 }  #=> [0, 1]`),
    ],
    hints: [
      note("値を記録する配列は `vm.c` の静的変数に保持します。`vm.inc` は `vm_exec.c` 経由で `vm.c` に `#include` されているため、`#include \"vm_exec.c\"` より前で宣言すれば `vm.inc` からも参照できます。GC に回収されないよう、`Init_VM` で `rb_gc_register_address` に登録してください。"),
      note("`p 0` も逆アセンブル（`disasm`）してみてください。"),
    ],
    answer: [
      diff("build/vm.inc", `
@@ -879,6 +879,7 @@ INSN_ENTRY(putobject)
     CHECK_VM_STACK_OVERFLOW_FOR_INSN(VM_REG_CFP, INSN_ATTR(retn));
     INC_SP(INSN_ATTR(sp_inc));
     TOPN(0) = val;
+    if (!NIL_P(putobject_log)) rb_ary_push(putobject_log, val);
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_NONE));
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_MOVED));
 #   undef INSN_ATTR
@@ -5026,6 +5027,7 @@ INSN_ENTRY(putobject_INT2FIX_0_)
     CHECK_VM_STACK_OVERFLOW_FOR_INSN(VM_REG_CFP, INSN_ATTR(retn));
     INC_SP(INSN_ATTR(sp_inc));
     TOPN(0) = val;
+    if (!NIL_P(putobject_log)) rb_ary_push(putobject_log, val);
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_NONE));
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_MOVED));
 #   undef INSN_ATTR
@@ -5056,6 +5058,7 @@ INSN_ENTRY(putobject_INT2FIX_1_)
     CHECK_VM_STACK_OVERFLOW_FOR_INSN(VM_REG_CFP, INSN_ATTR(retn));
     INC_SP(INSN_ATTR(sp_inc));
     TOPN(0) = val;
+    if (!NIL_P(putobject_log)) rb_ary_push(putobject_log, val);
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_NONE));
     VM_ASSERT(!RB_TYPE_P(TOPN(0), T_MOVED));
 #   undef INSN_ATTR`),
      diff("ruby/vm.c", `
@@ -708,6 +708,18 @@
 
 #include "vm_insnhelper.c"
 
+static VALUE putobject_log = Qnil;
+
+static VALUE
+vm_putobjects(VALUE self)
+{
+    VALUE log = rb_ary_new();
+    putobject_log = log;
+    rb_yield(Qnil);
+    putobject_log = Qnil;
+    return log;
+}
+
 #include "vm_exec.c"
 
 #include "vm_method.c"
@@ -4779,6 +4791,8 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_gc_register_address(&putobject_log);
+    rb_define_singleton_method(rb_cRubyVM, "putobjects", vm_putobjects, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".putobjects" do
    it "ブロックの中で積んだ値を順に返す" do
      expect(RubyVM.putobjects { x = 5; y = :a }).to eq([5, :a])
    end

    it "0 と 1 も返す" do
      expect(RubyVM.putobjects { x = 0; y = 1 }).to eq([0, 1])
    end

    it "ブロックの外で積んだ値は返さない" do
      RubyVM.putobjects { x = 5 }
      y = 7
      expect(RubyVM.putobjects { z = 9 }).to eq([9])
    end
  end
end`),
  },
  {
    slug: "outer-locals",
    title: "getlocal 命令",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。同じ変数 `x` を読む命令が、ブロックのネストの深さによってどう変わるか確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("x = 1; p x").disasm
puts RubyVM::InstructionSequence.compile("x = 1; [1].each { p x }").disasm
puts RubyVM::InstructionSequence.compile("x = 1; [1].each { [2].each { p x } }").disasm`),
      p("2. {{vm.inc:4901|val = *(vm_get_ep(GET_EP(), level) - idx);}} は、1 つ外側のスコープにある変数を読む `getlocal_WC_1` 命令の処理です。この行の直後に次の 1 行を追加して `make` し、下のコードを実行してどれが 100 になるか確認します。"),
      c(`if (val == INT2FIX(1)) val = INT2FIX(100);`),
      rb(`
x = 1
p x
[1].each { p x }
[1].each { [2].each { p x } }`),
    ],
    refs: [
      { title: "Advent of YARV: Part 8 - Local variables (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/08/advent-of-yarv-part-8.html" },
      { title: "Advent of YARV: Part 9 - Local variables (2)（Kevin Newton）", url: "https://kddnewton.com/2022/12/09/advent-of-yarv-part-9.html" },
      { title: "Advent of YARV: Part 10 - Local variables (3)（Kevin Newton）", url: "https://kddnewton.com/2022/12/10/advent-of-yarv-part-10.html" },
      { title: "第 16 章「ブロック」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/iterator.html" },
      { title: "Ruby VM Stack and Frame Layout（Ruby 公式ドキュメント）", url: "https://docs.ruby-lang.org/en/master/contributing/vm_stack_and_frames_md.html" },
    ],
    task: [
      p("ブロックの実行中に、外側のスコープのローカル変数を読み込んだ回数を返す `RubyVM.outer_reads` を実装してください。"),
      rb(`
x = 1
p RubyVM.outer_reads { x + x }          #=> 2
p RubyVM.outer_reads { y = 1; y }       #=> 0
p RubyVM.outer_reads { [1].each { x } } #=> 1`),
    ],
    hints: [
      note("回数は `vm.c` の静的変数でカウントします。`vm.inc` は `vm_exec.c` 経由で `vm.c` に `#include` されているため、`#include \"vm_exec.c\"` より前で宣言すれば `vm.inc` からも参照できます。"),
    ],
    answer: [
      diff("build/vm.inc", `
@@ -88,6 +88,7 @@ INSN_ENTRY(getlocal)
 #   line 81 "../ruby/insns.def"
 {
     val = *(vm_get_ep(GET_EP(), level) - idx);
+    if (level > 0) outer_reads++;
     RB_DEBUG_COUNTER_INC(lvar_get);
     (void)RB_DEBUG_COUNTER_INC_IF(lvar_get_dynamic, level > 0);
 }
@@ -4899,6 +4900,7 @@ INSN_ENTRY(getlocal_WC_1)
 #   line 81 "../ruby/insns.def"
 {
     val = *(vm_get_ep(GET_EP(), level) - idx);
+    if (level > 0) outer_reads++;
     RB_DEBUG_COUNTER_INC(lvar_get);
     (void)RB_DEBUG_COUNTER_INC_IF(lvar_get_dynamic, level > 0);
 }`),
      diff("ruby/vm.c", `
@@ -708,6 +708,16 @@
 
 #include "vm_insnhelper.c"
 
+static unsigned long outer_reads;
+
+static VALUE
+vm_outer_reads(VALUE self)
+{
+    unsigned long before = outer_reads;
+    rb_yield(Qnil);
+    return ULONG2NUM(outer_reads - before);
+}
+
 #include "vm_exec.c"
 
 #include "vm_method.c"
@@ -4779,6 +4789,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "outer_reads", vm_outer_reads, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".outer_reads" do
    it "1 つ外のスコープの変数を読んだ回数を返す" do
      x = 1
      expect(RubyVM.outer_reads { x + x }).to eq(2)
    end

    it "ブロックの中の変数は数えない" do
      expect(RubyVM.outer_reads { y = 1; y }).to eq(0)
    end

    it "2 つ外のスコープの変数も数える" do
      x = 1
      expect(RubyVM.outer_reads { [1].each { x } }).to eq(1)
    end
  end
end`),
  },
  {
    slug: "frame-depth",
    title: "フレーム",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。メソッドやブロックを呼び出したとき、コールフレームがどのように積まれるか確認します。"),
      rb(`
def f(n) = n == 0 ? caller(0).size : f(n - 1)
p f(0), f(3)
puts [1].map { caller(0) }`),
      p("2. `main.rb` に次のコードを書いて実行し、引数 `n` が命令列のどこに配置されているか確認します。"),
      rb(`puts RubyVM::InstructionSequence.compile("def f(n) = n").disasm`),
    ],
    refs: [
      { title: "Advent of YARV: Part 3 - Frames and events（Kevin Newton）", url: "https://kddnewton.com/2022/12/03/advent-of-yarv-part-3.html" },
      { title: "第 14 章「コンテキスト」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/module.html" },
      { title: "Ruby VM Stack and Frame Layout（Ruby 公式ドキュメント）", url: "https://docs.ruby-lang.org/en/master/contributing/vm_stack_and_frames_md.html" },
    ],
    task: [
      p("呼び出し元のフレームを含め、そこから最も古いフレームまでの深さ（フレーム数）を返す `RubyVM.frame_depth` を実装してください。"),
      rb(`
def f(n) = n == 0 ? RubyVM.frame_depth : f(n - 1)
p f(3) - f(0)                           #=> 3
base = RubyVM.frame_depth
p [1].map { RubyVM.frame_depth - base } #=> [2]`),
    ],
    hints: [note("フレームは配列のように連続して並んでおり、`RUBY_VM_PREVIOUS_CONTROL_FRAME(cfp)` は `cfp + 1` を返します。最も古いフレームの 1 つ後ろは `RUBY_VM_END_CONTROL_FRAME(ec)` で取得できます。")],
    answer: [
      diff("ruby/vm.c", `
@@ -710,6 +710,13 @@
 
 #include "vm_exec.c"
 
+static VALUE
+vm_frame_depth(VALUE self)
+{
+    const rb_execution_context_t *ec = GET_EC();
+    return LONG2NUM(RUBY_VM_END_CONTROL_FRAME(ec) - RUBY_VM_PREVIOUS_CONTROL_FRAME(ec->cfp));
+}
+
 #include "vm_method.c"
 #include "vm_eval.c"
 
@@ -4779,6 +4786,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "frame_depth", vm_frame_depth, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".frame_depth" do
    def f(n) = n == 0 ? RubyVM.frame_depth : f(n - 1)

    it "メソッドを 1 段呼ぶごとに 1 増える" do
      expect(f(3) - f(0)).to eq(3)
    end

    it "ブロックの中では、map とブロックの 2 つ増える" do
      base = RubyVM.frame_depth
      expect([1].map { RubyVM.frame_depth - base }).to eq([2])
    end

    it "同じフレームなら同じ値" do
      expect(RubyVM.frame_depth).to eq(RubyVM.frame_depth)
    end
  end
end`),
  },
  {
    slug: "branch",
    title: "branchif・branchunless 命令",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。三項演算子 `? :` と `||` がそれぞれどの命令で分岐するかを確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("x = 0; x ? :true : :false").disasm
puts RubyVM::InstructionSequence.compile("x = 0; x || :or").disasm`),
      p("2. Ruby の真偽判定は `RTEST`（`nil` と `false` のみが偽）で行われます。{{vm.inc:3355|if (!RTEST(val)) {}} が `branchunless` 命令の判定部分です。この行を次のように書き換えて `make` し、下のコードを実行してどの結果が変わるか確認します。"),
      c(`if (!RTEST(val) || val == INT2FIX(0)) {`),
      rb(`
x = 0
p(x ? :true : :false)
p(x && :and)
p(x || :or)
p(0 ? :true : :false)`),
      p("3. `main.rb` に次のコードを書いて実行します。手順 2 で `0 ? :true : :false` の結果が変わらなかった理由を確認します。"),
      rb(`puts RubyVM::InstructionSequence.compile("0 ? :true : :false").disasm`),
    ],
    refs: [
      { title: "Advent of YARV: Part 14 - Branching（Kevin Newton）", url: "https://kddnewton.com/2022/12/14/advent-of-yarv-part-14.html" },
      { title: "Advent of YARV: Part 2 - Manipulating the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/02/advent-of-yarv-part-2.html" },
    ],
    task: [
      p("`RubyVM.falsy_zero = true` が設定されている間だけ、整数の `0` を偽として扱うようにしてください。"),
      rb(`
x = 0
RubyVM.falsy_zero = true
p(x ? :true : :false) #=> :false
p(x || :or)           #=> :or
RubyVM.falsy_zero = false
p(x ? :true : :false) #=> :true`),
    ],
    hints: [
      note("フラグは `vm.c` の静的変数として保持します。`#include \"vm_exec.c\"` より前で宣言すれば `vm.inc` からも参照できます。"),
    ],
    answer: [
      diff("build/vm.inc", `
@@ -3311,7 +3311,7 @@ INSN_ENTRY(branchif)
 #   define NAME_OF_CURRENT_INSN branchif
 #   line 1277 "../ruby/insns.def"
 {
-    if (RTEST(val)) {
+    if (RTEST(val) && !(falsy_zero && val == INT2FIX(0))) {
         RUBY_VM_CHECK_INTS(ec);
         JUMP(dst);
     }
@@ -3352,7 +3352,7 @@ INSN_ENTRY(branchunless)
 #   define NAME_OF_CURRENT_INSN branchunless
 #   line 1292 "../ruby/insns.def"
 {
-    if (!RTEST(val)) {
+    if (!RTEST(val) || (falsy_zero && val == INT2FIX(0))) {
         RUBY_VM_CHECK_INTS(ec);
         JUMP(dst);
     }`),
      diff("ruby/vm.c", `
@@ -708,6 +708,15 @@
 
 #include "vm_insnhelper.c"
 
+static bool falsy_zero;
+
+static VALUE
+vm_set_falsy_zero(VALUE self, VALUE flag)
+{
+    falsy_zero = RTEST(flag);
+    return flag;
+}
+
 #include "vm_exec.c"
 
 #include "vm_method.c"
@@ -4779,6 +4788,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "falsy_zero=", vm_set_falsy_zero, 1);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".falsy_zero=" do
    let(:zero) { 0 }

    it "true の間は、条件の 0 が偽になる" do
      x = zero
      RubyVM.falsy_zero = true
      r = x ? :true : :false
      RubyVM.falsy_zero = false
      expect(r).to eq(:false)
    end

    it "true の間は、|| の左の 0 が偽になる" do
      x = zero
      RubyVM.falsy_zero = true
      r = x || :or
      RubyVM.falsy_zero = false
      expect(r).to eq(:or)
    end

    it "false に戻すと、0 は真になる" do
      x = zero
      RubyVM.falsy_zero = true
      RubyVM.falsy_zero = false
      r = x ? :true : :false
      expect(r).to eq(:true)
    end
  end
end`),
  },
  {
    slug: "opt-plus",
    title: "opt_plus 命令",
    body: [
      p("ここからのテーマ：`+` や `foo.bar` は、どのような経路で C 関数にたどり着くのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。`+` をそのまま書いたときと `send` で呼んだときの命令列の違いを確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("x = 1; y = 2; p x + y").disasm
puts RubyVM::InstructionSequence.compile("x = 1; y = 2; p x.send(:+, y)").disasm`),
      p("2. `opt_plus` の高速パス（`vm_opt_plus`）と、通常の C 関数呼び出しの両方にデバッグ出力を入れます。{{vm_insnhelper.c:7064|return rb_fix_plus_fix(recv, obj);}} の直前に下の 1 行目を、{{vm_insnhelper.c:3936|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前に 2 行目を追加します。"),
      c(`
fprintf(stderr, "fast path\\n");
if (me->def->original_id == idPLUS) fprintf(stderr, "cfunc +\\n");`),
      p("3. `make` し、次のコードを実行します。各処理でどちらのログが出力されるか確認します。"),
      rb(`
x = 1
y = 2
p x + y
p x.send(:+, y)
p 1.5 + 2
Integer.prepend(Module.new { def +(other) = super })
p x + y`),
      note("`1.5 + 2` も `opt_plus` 命令で実行されます。整数の高速パスを通れないときにどの経路が呼ばれるかに注目してください。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 0 - Introduction（Kevin Newton）", url: "https://kddnewton.com/2022/11/30/advent-of-yarv-part-0.html" },
      { title: "Advent of YARV: Part 7 - Calling methods (2)（Kevin Newton）", url: "https://kddnewton.com/2022/12/07/advent-of-yarv-part-7.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("手順 2 の `fast path`（整数どうしの高速パス）を通った回数を返す `RubyVM.opt_plus_count` を実装してください。"),
      rb(`
a = 1
b = 2
before = RubyVM.opt_plus_count
a + b
p RubyVM.opt_plus_count - before #=> 1
a.send(:+, b)
p RubyVM.opt_plus_count - before #=> 1`),
    ],
    hints: [note("回数は `vm_insnhelper.c` の静的変数でカウントします。`vm_insnhelper.c` は `vm.c` に `#include` されているため、`vm.c` の `Init_VM` からその変数を返す関数を登録できます。`rb_cRubyVM` を定義した行より後に追加してください。")],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -7056,11 +7056,20 @@
 #endif
 }
 
+static unsigned long opt_plus_count;
+
+static VALUE
+vm_opt_plus_count(VALUE self)
+{
+    return ULONG2NUM(opt_plus_count);
+}
+
 static VALUE
 vm_opt_plus(VALUE recv, VALUE obj)
 {
     if (FIXNUM_2_P(recv, obj) &&
         OP_UNREDEFINED_P(PLUS, INTEGER)) {
+        opt_plus_count++;
         return rb_fix_plus_fix(recv, obj);
     }
     else if (FLONUM_2_P(recv, obj) &&`),
      diff("ruby/vm.c", `
@@ -4779,6 +4779,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "opt_plus_count", vm_opt_plus_count, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".opt_plus_count" do
    let(:a) { 1 }
    let(:b) { 2 }

    context "整数どうしを + で足したとき" do
      it "1 増える" do
        x = a
        y = b
        before = RubyVM.opt_plus_count
        x + y
        expect(RubyVM.opt_plus_count - before).to eq(1)
      end
    end

    context "send(:+) で呼んだとき" do
      it "増えない" do
        x = a
        y = b
        before = RubyVM.opt_plus_count
        x.send(:+, y)
        expect(RubyVM.opt_plus_count - before).to eq(0)
      end
    end

    context "Integer#+ を再定義したとき" do
      it "増えない" do
        Integer.prepend(Module.new { def +(other) = super })
        x = a
        y = b
        before = RubyVM.opt_plus_count
        x + y
        expect(RubyVM.opt_plus_count - before).to eq(0)
      end
    end
  end
end`),
  },
  {
    slug: "cfunc-call",
    title: "C の関数の呼び出し",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`size` と `at` の呼び出しが、それぞれどの命令になるか確認します。"),
      rb(`
puts RubyVM::InstructionSequence.compile("[1].size").disasm
puts RubyVM::InstructionSequence.compile("[1].at(0)").disasm`),
      p("2. 前の章と同じ箇所（{{vm_insnhelper.c:3936|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前）に、呼ばれたメソッド名をすべて出力する次の 1 行を追加して `make` します。下のコードを実行し、どのメソッドが出力されるか確認します。"),
      c(`fprintf(stderr, "cfunc %s\\n", rb_id2name(me->def->original_id));`),
      rb(`
p 1 + 2
[1, 2].at(0)
[1, 2].first
[1].size
"a".upcase`),
      p("3. `main.rb` に次のコードを書いて実行し、手順 2 で `first` が出力されなかった理由を確認します。"),
      rb(`p Array.instance_method(:first).source_location`),
      p("4. {{vm_insnhelper.c:2313|vm_search_method_slowpath0(VALUE cd_owner, struct rb_call_data *cd, VALUE klass)}} は、呼び出し箇所ごとのメソッドキャッシュがミスしたときに呼ばれます。この関数の先頭に次の 1 行を追加して `make` し、下のコードを実行します。`miss at` が何回出力されるか確認します。"),
      c(`fprintf(stderr, "miss %s\\n", rb_id2name(vm_ci_mid(cd->ci)));`),
      rb(`3.times { [1, 2].at(0) }`),
    ],
    refs: [
      { title: "Advent of YARV: Part 6 - Calling methods (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/06/advent-of-yarv-part-6.html" },
      { title: "Advent of YARV: Part 7 - Calling methods (2)（Kevin Newton）", url: "https://kddnewton.com/2022/12/07/advent-of-yarv-part-7.html" },
      { title: "YARV Maniacs 【第 6 回】 YARV 命令セット (3) メソッドディスパッチ（るびま）", url: "https://magazine.rubyist.net/articles/0012/0012-YarvManiacs.html" },
      { title: "第 15 章「メソッド」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/method.html" },
    ],
    task: [
      p("ブロックの実行中に、手順 2 の箇所を通って呼ばれた C 実装のメソッド名を、呼ばれた順に配列で返す `RubyVM.cfunc_calls` を実装してください。"),
      rb(`
p RubyVM.cfunc_calls { [1, 2].at(0); "a".upcase } #=> [:at, :upcase]
p RubyVM.cfunc_calls { [1].size }                 #=> []`),
    ],
    hints: [
      note("メソッド名を記録する配列は `vm.c` の静的変数に保持します。`vm_insnhelper.c` は `vm.c` に `#include` されているため、`#include \"vm_insnhelper.c\"` より前で宣言すれば参照できます。GC に回収されないよう、`Init_VM` で `rb_gc_register_address` に登録してください。"),
    ],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -3933,6 +3933,7 @@
     if (len >= 0) rb_check_arity(argc, len, len);
 
     reg_cfp->sp = stack_bottom;
+    if (!NIL_P(cfunc_log)) rb_ary_push(cfunc_log, ID2SYM(me->def->original_id));
     val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);
 
     CHECK_CFP_CONSISTENCY("vm_call_cfunc");`),
      diff("ruby/vm.c", `
@@ -706,8 +706,20 @@
 
 static const rb_box_t * current_box_on_cfp(const rb_execution_context_t *ec, const rb_control_frame_t *cfp);
 
+static VALUE cfunc_log = Qnil;
+
 #include "vm_insnhelper.c"
 
+static VALUE
+vm_cfunc_calls(VALUE self)
+{
+    VALUE log = rb_ary_new();
+    cfunc_log = log;
+    rb_yield(Qnil);
+    cfunc_log = Qnil;
+    return log;
+}
+
 #include "vm_exec.c"
 
 #include "vm_method.c"
@@ -4779,6 +4791,8 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_gc_register_address(&cfunc_log);
+    rb_define_singleton_method(rb_cRubyVM, "cfunc_calls", vm_cfunc_calls, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".cfunc_calls" do
    it "C の関数で書かれたメソッドを順に返す" do
      expect(RubyVM.cfunc_calls { [1, 2].at(0); "a".upcase }).to eq([:at, :upcase])
    end

    it "Ruby で書かれたメソッドは返さない" do
      expect(RubyVM.cfunc_calls { [1, 2].first }).to eq([])
    end

    it "特化命令で処理されたメソッドは返さない" do
      expect(RubyVM.cfunc_calls { [1].size }).to eq([])
    end

    it "send で呼んだときは返す" do
      expect(RubyVM.cfunc_calls { [1].send(:size) }).to eq([:size])
    end
  end
end`),
  },
  {
    slug: "module-mixins",
    title: "メソッド探索",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`include` や `prepend` したモジュールが `ancestors` のどの位置に入るかを確認します。"),
      rb(`
module A; end
module B; end

class C
  include A
  prepend B
end

p C.ancestors`),
      p("2. メソッド探索は `search_method0` で行われ、スーパークラス（`RCLASS_SUPER`）を 1 つずつたどりながらメソッドテーブルを引いています。{{vm_method.c:1926|RB_DEBUG_COUNTER_INC(mc_search_super);}} の直後に次の 1 行を追加して `make` し、下のコードを実行します。"),
      c(`if (id == rb_intern("hello")) fprintf(stderr, "search %s\\n", rb_class2name(BUILTIN_TYPE(klass) == T_ICLASS ? RBASIC_CLASS(klass) : klass));`),
      rb(`
module A; end
module B; end

class C
  include A
  prepend B
end

class Object
  def hello = :hello
end

o = C.new
warn "-- 1 回目"
p o.hello
warn "-- 2 回目"
p o.hello`),
      list(
        "1 回目の呼び出しではどの順に探索されたか、また `C` が 2 回出力されるのはなぜかを確認します",
        "2 回目の呼び出しで探索が行われないのはなぜか考えてみます（前の章の手順 4 で見たキャッシュ）",
      ),
      note("`include` したモジュールは、そのモジュールを指す `T_ICLASS` という内部クラスとして継承チェーンに挿入されます。`prepend` すると、`C` 本来のメソッドテーブルは `C` の後ろに作られる origin（こちらも `T_ICLASS`）へ移ります。"),
      p("3. 手順 2 で追加した行を元に戻し、{{class.c:2167|if (p != RCLASS_ORIGIN(p)) continue;}} の行を削除して `make` します。手順 1 と同じコードを実行し、`ancestors` の結果がどう変わるか確認します。"),
    ],
    refs: [
      { title: "Better Know A Ruby Thing: Method Lookup（Noel Rappin）", url: "https://buttondown.com/noelrap/archive/better-know-a-ruby-thing-method-lookup" },
      { title: "Module#prepend（るりま）", url: "https://docs.ruby-lang.org/ja/latest/method/Module/i/prepend.html" },
      { title: "第 4 章「クラス」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/class.html" },
    ],
    task: [
      p("`ancestors` に含まれる要素のうち、モジュールだけを同じ順序で返す `Module#mixins` を実装してください。"),
      rb(`
module A; end
module B; end

class C
  include A
  prepend B
end

p C.ancestors #=> [B, C, A, Object, Kernel, BasicObject]
p C.mixins    #=> [B, A, Kernel]`),
    ],
    hints: [note("`ancestors` は `object.c` の `InitVM_Object` で登録されています。関数本体は `class.c` に定義し、`object.c` で同じように登録してください。`object.c` 側では `InitVM_Object` より前に関数のプロトタイプ宣言が必要です。")],
    answer: [
      diff("ruby/class.c", `
@@ -2154,6 +2154,20 @@
  */
 
 VALUE
+rb_mod_mixins(VALUE mod)
+{
+    VALUE p, ary = rb_ary_new();
+
+    for (p = mod; p; p = RCLASS_SUPER(p)) {
+        if (p != RCLASS_ORIGIN(p)) continue;
+        if (BUILTIN_TYPE(p) == T_ICLASS && RB_TYPE_P(METACLASS_OF(p), T_MODULE)) {
+            rb_ary_push(ary, METACLASS_OF(p));
+        }
+    }
+    return ary;
+}
+
+VALUE
 rb_mod_ancestors(VALUE mod)
 {
     VALUE p, ary = rb_ary_new();`),
      diff("ruby/object.c", `
@@ -4403,6 +4403,8 @@
  *
  */
 
+VALUE rb_mod_mixins(VALUE mod);
+
 void
 InitVM_Object(void)
 {
@@ -4655,6 +4657,7 @@
     rb_define_method(rb_cModule, "name", rb_mod_name, 0);  /* in variable.c */
     rb_define_method(rb_cModule, "set_temporary_name", rb_mod_set_temporary_name, 1);  /* in variable.c */
     rb_define_method(rb_cModule, "ancestors", rb_mod_ancestors, 0); /* in class.c */
+    rb_define_method(rb_cModule, "mixins", rb_mod_mixins, 0);
     rb_define_method(rb_cModule, "descendants", rb_mod_descendants, 0); /* in class.c */
 
     rb_define_method(rb_cModule, "attr", rb_mod_attr, -1);`),
    ],
    spec: spec(`
RSpec.describe Module do
  describe "#mixins" do
    context "include と prepend をしたとき" do
      it "prepend したモジュールを先に返す" do
        a = Module.new
        b = Module.new
        klass = Class.new { include a; prepend b }
        expect(klass.mixins.first(2)).to eq([b, a])
      end
    end

    context "BasicObject を直接継承したとき" do
      it "空の配列を返す" do
        expect(Class.new(BasicObject).mixins).to eq([])
      end
    end
  end
end`),
  },
  {
    slug: "method-missing",
    title: "メソッドが見つからないとき",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。private メソッドを外から呼び出した `foo.baz` がどう振る舞うか確認します。"),
      rb(`
class Foo
  def bar = :bar
  def method_missing(name, *args) = [:missing, name]
  private def baz = :baz
end

foo = Foo.new
p foo.bar
p foo.unknown
p foo.baz`),
      p("2. VM が `method_missing` を呼び出す箇所にデバッグ出力を入れます。{{vm_insnhelper.c:4599|RB_DEBUG_COUNTER_INC(ccf_method_missing);}} の直後に次の 1 行を追加して `make` し、下のコードを実行します。どの呼び出しでどのログが出るか確認します。"),
      c(`fprintf(stderr, "method_missing %s%s\\n", rb_id2name(vm_ci_mid(orig_ci)), reason & MISSING_PRIVATE ? " (private)" : "");`),
      rb(`
class Foo
  def bar = :bar
  def method_missing(name, *args) = [:missing, name]
  private def baz = :baz
end

foo = Foo.new
p foo.bar
p foo.unknown
p foo.baz
begin; Object.new.qux; rescue NoMethodError => e; p e; end`),
      note("`method_missing` を定義していないクラスでも、`BasicObject#method_missing` が継承されています。`Object.new.qux` のログ出力と例外の関係を考えてみてください。"),
    ],
    refs: [
      { title: "Advent of YARV: Part 6 - Calling methods (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/06/advent-of-yarv-part-6.html" },
      { title: "BasicObject#method_missing（るりま）", url: "https://docs.ruby-lang.org/ja/latest/method/BasicObject/i/method_missing.html" },
      { title: "YARV Maniacs 【第 6 回】 YARV 命令セット (3) メソッドディスパッチ（るびま）", url: "https://magazine.rubyist.net/articles/0012/0012-YarvManiacs.html" },
    ],
    task: [
      p("private メソッドを外から呼び出したときは、`method_missing` を経由せず、直接 `NoMethodError` を発生させるようにしてください。"),
      rb(`
class Foo
  def method_missing(name, *args) = [:missing, name]
  private def baz = :baz
end

foo = Foo.new
p foo.unknown #=> [:missing, :unknown]
p foo.baz     #=> private method 'baz' called for Foo (NoMethodError)`),
    ],
    hints: [
      note("呼び出すメソッドの可視性（public・private・protected）は、`vm_call_method` で確認しています。"),
      note("例外は `rb_raise(rb_eNoMethodError, \"private method '%s' called for %\"PRIsVALUE, …)` のように発生させます。`%\"PRIsVALUE` には Ruby のオブジェクト（ここでは `rb_obj_class(calling->recv)`）を渡せます。"),
    ],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -5170,6 +5170,7 @@
             if (!(vm_ci_flag(ci) & VM_CALL_FCALL)) {
                 enum method_missing_reason stat = MISSING_PRIVATE;
                 if (vm_ci_flag(ci) & VM_CALL_VCALL) stat |= MISSING_VCALL;
+                rb_raise(rb_eNoMethodError, "private method '%s' called for %"PRIsVALUE, rb_id2name(vm_ci_mid(ci)), rb_obj_class(calling->recv));

                 vm_cc_method_missing_reason_set(cc, stat);
                 CC_SET_FASTPATH(cc, vm_call_method_missing, TRUE);`),
    ],
    spec: spec(`
RSpec.describe "private のメソッドの呼び出し" do
  let(:klass) do
    Class.new do
      def method_missing(name, *) = [:missing, name]
      def respond_to_missing?(*) = true
      def call_baz = baz
      private def baz = :baz
    end
  end

  it "外から呼ぶと、method_missing に回さず NoMethodError を投げる" do
    expect { klass.new.baz }.to raise_error(NoMethodError, /private method 'baz'/)
  end

  it "見つからないメソッドは、今まで通り method_missing に回す" do
    expect(klass.new.unknown).to eq([:missing, :unknown])
  end

  it "中からは呼べる" do
    expect(klass.new.call_baz).to eq(:baz)
  end
end`),
  },
  {
    slug: "ivar-cache",
    title: "インスタンス変数とキャッシュ",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`getinstancevariable` 命令に付いているオペランドを確認します。"),
      rb(`puts RubyVM::InstructionSequence.compile("@a = 1; @a").disasm`),
      p("2. インスタンス変数の格納位置は、オブジェクトの形（Object Shape：インスタンス変数を追加した順序など）で決まります。{{vm_insnhelper.c:1312|else { // cache miss case}} の直後に次の 1 行を追加して `make` し、下のコードを実行します。`miss @a` が何回出力されるか確認します。"),
      c(`if (id == rb_intern("@a")) fprintf(stderr, "miss @a\\n");`),
      rb(`
class R
  def initialize(first) = first ? (@a = 1; @b = 2) : (@b = 2; @a = 1)
  def a = @a
end
s1 = R.new(true)
s2 = R.new(false)
3.times { s1.a }
[s1, s2, s1, s2].each { |r| r.a }`),
    ],
    refs: [
      { title: "Advent of YARV: Part 11 - Class and instance variables（Kevin Newton）", url: "https://kddnewton.com/2022/12/11/advent-of-yarv-part-11.html" },
      { title: "Performance impact of the memoization idiom on modern Ruby（Rails at Scale）", url: "https://railsatscale.com/2023-10-24-memoization-pattern-and-object-shapes/" },
      { title: "Feature #18776: Object Shapes（Ruby Issue Tracking System）", url: "https://bugs.ruby-lang.org/issues/18776" },
    ],
    task: [
      p("ブロックの実行中に、インスタンス変数の読み込みでキャッシュミスが起きた回数を返す `RubyVM.ivar_misses` を実装してください。"),
      rb(`
class R
  def initialize(first) = first ? (@a = 1; @b = 2) : (@b = 2; @a = 1)
  def a = @a
end

s1 = R.new(true)
s2 = R.new(false)
s1.a
p RubyVM.ivar_misses { 3.times { s1.a } }                 #=> 0
p RubyVM.ivar_misses { [s1, s2, s1, s2].each { |r| r.a } } #=> 3`),
    ],
    hints: [note("回数は `vm.c` の静的変数でカウントします。`vm_insnhelper.c` から参照するため、`#include \"vm_insnhelper.c\"` より前で宣言してください。")],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -1310,6 +1310,7 @@
         RUBY_ASSERT(!UNDEF_P(val));
     }
     else { // cache miss case
+        ivar_misses++;
 #if USE_DEBUG_COUNTER
         if (is_attr) {
             if (cache.shape_offset != INVALID_SHAPE_ID) {`),
      diff("ruby/vm.c", `
@@ -706,10 +706,20 @@
 
 static const rb_box_t * current_box_on_cfp(const rb_execution_context_t *ec, const rb_control_frame_t *cfp);
 
+static unsigned long ivar_misses;
+
 #include "vm_insnhelper.c"
 
 #include "vm_exec.c"
 
+static VALUE
+vm_ivar_misses(VALUE self)
+{
+    unsigned long before = ivar_misses;
+    rb_yield(Qnil);
+    return ULONG2NUM(ivar_misses - before);
+}
+
 #include "vm_method.c"
 #include "vm_eval.c"
 
@@ -4779,6 +4789,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "ivar_misses", vm_ivar_misses, 0);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".ivar_misses" do
    let(:klass) do
      Class.new do
        def initialize(first) = first ? (@a = 1; @b = 2) : (@b = 2; @a = 1)
        def a = @a
      end
    end

    it "同じ形のオブジェクトなら外れない" do
      s1 = klass.new(true)
      s3 = klass.new(true)
      s1.a
      expect(RubyVM.ivar_misses { [s1, s3, s1].each { |r| r.a } }).to eq(0)
    end

    it "インスタンス変数を足した順が違うと外れる" do
      s1 = klass.new(true)
      s2 = klass.new(false)
      s1.a
      expect(RubyVM.ivar_misses { [s1, s2, s1, s2].each { |r| r.a } }).to eq(3)
    end
  end
end`),
  },
  {
    slug: "bmethod-proc",
    title: "proc と lambda",
    body: [
      p("ここからのテーマ：ブロックは、なぜ外側の変数や `self` を参照できるのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。proc と lambda で、足りない引数の扱いがどう違うか確認します。"),
      rb(`
pr = proc { |a, b| [a, b] }
l = lambda { |a, b| [a, b] }
p pr.lambda?, l.lambda?
p pr.call(1)
p((l.call(1) rescue $!))`),
      p("2. proc と lambda の違いは、Proc オブジェクトが持つ `is_lambda` という 1 ビットのフラグだけです。`define_method` に proc を渡して次のコードを実行し、proc と lambda のどちらとして振る舞うか確認します。"),
      rb(`
pr = proc { |a, b| [a, b] }
class Foo; end
Foo.define_method(:m, pr)
p((Foo.new.m(1) rescue $!))`),
      p("3. `define_method` は、渡された proc を {{proc.c:3211|proc->header.is_lambda = TRUE;}} で lambda に変換しています。この行を削除して `make` し、手順 2 と同じコードを実行して結果が変わるか確認します。"),
      note("結果が変わらない理由は、メソッドとして呼び出すときの VM の経路にあります（詳しくは課題のヒントを参照してください）。"),
    ],
    refs: [
      { title: "Feature #16499: define_method(non_lambda) should not change the semantics of the given Proc（Ruby Issue Tracking System）", url: "https://bugs.ruby-lang.org/issues/16499" },
      { title: "手続きオブジェクトの挙動の詳細（るりま）", url: "https://docs.ruby-lang.org/ja/latest/doc/spec=2flambda_proc.html" },
      { title: "第 16 章「ブロック」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/iterator.html" },
    ],
    task: [
      p("`define_method` にブロックを渡して定義したメソッドを proc として扱い、足りない引数を `nil` で埋めるようにしてください。lambda を渡した場合は、従来どおり引数の個数をチェックします。"),
      rb(`
class Foo
  define_method(:pair) { |a, b| [a, b] }
  define_method(:strict, ->(a, b) { [a, b] })
end

p Foo.new.pair(1)   #=> [1, nil]
p Foo.new.strict(1) #=> ArgumentError`),
    ],
    hints: [note("`vm_call_iseq_bmethod` は lambda のときだけ使うようにします。proc のときは `vm_call_noniseq_bmethod` から `vm_invoke_bmethod` へ進むので、そこで proc の `is_lambda` フラグを渡します。")],
    answer: [
      diff("ruby/proc.c", `
@@ -3156,7 +3156,7 @@
     name = argv[0];
     id = rb_check_id(&name);
     if (argc == 1) {
-        body = rb_block_lambda();
+        body = rb_block_proc();
     }
     else {
         body = argv[1];
@@ -3208,7 +3208,6 @@
         if (vm_proc_iseq(procval) != NULL) {
             rb_proc_t *proc;
             GetProcPtr(procval, proc);
-            proc->header.is_lambda = TRUE;
             proc->header.is_from_method = TRUE;
         }
         rb_add_method(mod, id, VM_METHOD_TYPE_BMETHOD, (void *)procval, scope_visi->method_visi);`),
      diff("ruby/vm_insnhelper.c", `
@@ -4278,7 +4278,7 @@
     while (vm_block_type(block) == block_type_proc) {
         block = vm_proc_block(block->as.proc);
     }
-    if (vm_block_type(block) == block_type_iseq) {
+    if (vm_block_type(block) == block_type_iseq && proc->header.is_lambda) {
         CC_SET_FASTPATH(cc, vm_call_iseq_bmethod, TRUE);
         return vm_call_iseq_bmethod(ec, cfp, calling);
     }`),
      diff("ruby/vm.c", `
@@ -2059,7 +2059,7 @@
                      int argc, const VALUE *argv, int kw_splat, VALUE block_handler, const rb_callable_method_entry_t *me)
 {
     /* bmethod procs never carry a refinement cref (Proc#refined rejects them) */
-    return invoke_block_from_c_proc(ec, proc, self, argc, argv, kw_splat, block_handler, TRUE, NULL, me);
+    return invoke_block_from_c_proc(ec, proc, self, argc, argv, kw_splat, block_handler, proc->header.is_lambda, NULL, me);
 }
 
 VALUE`),
    ],
    spec: spec(`
RSpec.describe Module do
  describe "#define_method" do
    context "ブロックを渡したとき" do
      it "足りない引数を nil で埋める" do
        klass = Class.new { define_method(:pair) { |a, b| [a, b] } }
        expect(klass.new.pair(1)).to eq([1, nil])
      end
    end

    context "lambda を渡したとき" do
      it "引数の数が違うと ArgumentError になる" do
        klass = Class.new { define_method(:pair, ->(a, b) { [a, b] }) }
        expect { klass.new.pair(1) }.to raise_error(ArgumentError)
      end
    end
  end
end`),
  },
  {
    slug: "block-splat",
    title: "ブロック引数の自動展開",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。配列を 1 つ渡したとき、ブロックパラメータがどのように値を受け取るか確認します。"),
      rb(`
p [[1, 2]].map { |a, b| [a, b] }
p [[1, 2]].map { |a| a }
p [[1, 2]].map { |a, | a }
p proc { |a, b| [a, b] }.call([1, 2])
p((lambda { |a, b| [a, b] }.call([1, 2]) rescue $!))`),
      p("2. 配列を 1 つだけ受け取ったブロックは、{{vm_insnhelper.c:5544|calling->argc = vm_callee_setup_block_arg_arg0_splat(cfp, iseq, argv, arg0);}} で引数を自動展開しています。この行の直前に次の 1 行を追加して `make` し、手順 1 と同じコードを実行してどれで出力されるか確認します。"),
      c(`fprintf(stderr, "splat\\n");`),
    ],
    refs: [
      { title: "手続きオブジェクトの挙動の詳細（るりま）", url: "https://docs.ruby-lang.org/ja/latest/doc/spec=2flambda_proc.html" },
      { title: "Advent of YARV: Part 17 - Method parameters（Kevin Newton）", url: "https://kddnewton.com/2022/12/17/advent-of-yarv-part-17.html" },
      { title: "第 16 章「ブロック」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/iterator.html" },
    ],
    task: [
      p("`RubyVM.block_autosplat = false` が設定されている間だけ、ブロック引数の自動展開を無効にしてください。"),
      rb(`
RubyVM.block_autosplat = false
p [[1, 2]].map { |a, b| [a, b] } #=> [[[1, 2], nil]]
RubyVM.block_autosplat = true
p [[1, 2]].map { |a, b| [a, b] } #=> [[1, 2]]`),
    ],
    hints: [note("フラグは `vm.c` の静的変数として保持します。`vm_insnhelper.c` から参照するため、`#include \"vm_insnhelper.c\"` より前で宣言してください。")],
    answer: [
      diff("ruby/vm_insnhelper.c", `
@@ -5536,7 +5536,8 @@
 
         CALLER_SETUP_ARG(cfp, calling, ci, ISEQ_BODY(iseq)->param.lead_num);
 
-        if (arg_setup_type == arg_setup_block &&
+        if (block_autosplat &&
+            arg_setup_type == arg_setup_block &&
             calling->argc == 1 &&
             ISEQ_BODY(iseq)->param.flags.has_lead &&
             !ISEQ_BODY(iseq)->param.flags.ambiguous_param0 &&`),
      diff("ruby/vm.c", `
@@ -706,10 +706,19 @@
 
 static const rb_box_t * current_box_on_cfp(const rb_execution_context_t *ec, const rb_control_frame_t *cfp);
 
+static bool block_autosplat = true;
+
 #include "vm_insnhelper.c"
 
 #include "vm_exec.c"
 
+static VALUE
+vm_set_block_autosplat(VALUE self, VALUE flag)
+{
+    block_autosplat = RTEST(flag);
+    return flag;
+}
+
 #include "vm_method.c"
 #include "vm_eval.c"
 
@@ -4779,6 +4788,7 @@
      * This module is not portable between Ruby implementations.
      */
     rb_cRubyVM = rb_define_class("RubyVM", rb_cObject);
+    rb_define_singleton_method(rb_cRubyVM, "block_autosplat=", vm_set_block_autosplat, 1);
     rb_undef_alloc_func(rb_cRubyVM);
     rb_undef_method(CLASS_OF(rb_cRubyVM), "new");
     rb_define_singleton_method(rb_cRubyVM, "stat", vm_stat, -1);`),
    ],
    spec: spec(`
RSpec.describe RubyVM do
  describe ".block_autosplat=" do
    let(:pairs) { [[1, 2]] }

    it "false の間は展開しない" do
      RubyVM.block_autosplat = false
      r = pairs.map { |a, b| [a, b] }
      RubyVM.block_autosplat = true
      expect(r).to eq([[[1, 2], nil]])
    end

    it "true に戻すと展開する" do
      RubyVM.block_autosplat = false
      RubyVM.block_autosplat = true
      expect(pairs.map { |a, b| [a, b] }).to eq([[1, 2]])
    end
  end
end`),
  },
  {
    slug: "tap-eval",
    title: "ブロックと self",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`instance_exec` のブロック内で、`self` と外側の変数 `x` がどのように参照されるか確認します。"),
      rb(`
x = 10
o = Object.new
p o.instance_exec { [equal?(o), x] }`),
      p("2. ブロックは、定義された場所の環境（ローカル変数）と `self` をセットで保持しています。`instance_exec` は {{vm_eval.c:2282|new_captured.self = self;}} で `self` だけを差し替えて呼び出します。この行を削除して `make` し、手順 1 と同じコードを実行して結果がどう変わるか確認します。"),
    ],
    refs: [
      { title: "Understanding instance exec in ruby（BigBinary）", url: "https://www.bigbinary.com/blog/understanding-instance-exec-in-ruby" },
      { title: "第 17 章「動的評価」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/anyeval.html" },
    ],
    task: [
      p("ブロック内の `self` をレシーバに切り替えて実行し、最後にレシーバ自身を返す `Kernel#tap_eval` を実装してください。"),
      rb(`
p [1, 2].tap_eval { push(3) } #=> [1, 2, 3]
p [1, 2].tap { push(3) }      #=> NoMethodError`),
    ],
    hints: [note("`instance_exec` の本体は `vm_eval.c` の `rb_obj_instance_exec` です。C 関数から呼び出すと、呼び出し元の関数に渡されたブロックがそのまま引き継がれます。")],
    answer: [
      diff("ruby/vm_eval.c", `
@@ -2967,6 +2967,13 @@
     return (struct vm_ifunc *)ifunc;
 }
 
+static VALUE
+rb_obj_tap_eval(VALUE self)
+{
+    rb_obj_instance_exec(1, &self, self);
+    return self;
+}
+
 void
 Init_vm_eval(void)
 {
@@ -2992,6 +2999,7 @@
     rb_define_method(rb_mKernel, "send", rb_f_send, -1);
 #endif
     rb_define_method(rb_mKernel, "public_send", rb_f_public_send, -1);
+    rb_define_method(rb_mKernel, "tap_eval", rb_obj_tap_eval, 0);
 
     rb_define_method(rb_cModule, "module_exec", rb_mod_module_exec_internal, -1);
     rb_define_method(rb_cModule, "class_exec", rb_mod_module_exec_internal, -1);`),
    ],
    spec: spec(`
RSpec.describe Kernel do
  describe "#tap_eval" do
    context "ブロックの中で" do
      it "self がレシーバになる" do
        ary = [1, 2]
        ary.tap_eval { push(3) }
        expect(ary).to eq([1, 2, 3])
      end
    end

    context "呼んだとき" do
      it "レシーバを返す" do
        ary = []
        expect(ary.tap_eval {}).to equal(ary)
      end
    end
  end
end`),
  },
  {
    slug: "immediate",
    part: "第 3 部　組み込みメソッドを C で書く",
    title: "Object#immediate?",
    body: [
      p("ここからのテーマ：Ruby のオブジェクトは、C の世界ではどのように表現されているのか。"),
      p("1. `main.rb` に次のコードを書いて実行します。値によって `equal?` の結果や `object_id` の並び方がどう違うか確認します。"),
      rb(`
p 1.equal?(1)
p "a".equal?("a")
p (2**40).equal?(2**40)
p 1.object_id, 2.object_id, 3.object_id
p Object.new.object_id`),
    ],
    refs: [
      { title: "How Ruby Encodes References - Ruby Tiny Objects Explained（AppFolio Engineering）", url: "https://engineering.appfolio.com/appfolio-engineering/2019/6/25/how-ruby-encodes-references-ruby-tiny-objects-explained" },
      { title: "Ruby の object_id（Masaki Hara）", url: "https://speakerdeck.com/qnighy/rubynoobject-id" },
      { title: "第 2 章「オブジェクト」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/object.html" },
    ],
    task: [
      p("レシーバが即値なら `true`、そうでなければ `false` を返す `Object#immediate?` を実装してください。"),
      rb(`
p 1.immediate?         #=> true
p :sym.immediate?      #=> true
p nil.immediate?       #=> true
p((2**30).immediate?)  #=> false
p 1.5.immediate?       #=> false
p "str".immediate?     #=> false`),
    ],
    hints: [note("即値かどうかは `RB_SPECIAL_CONST_P(obj)` で判定でき、C の真偽値は `RBOOL(…)` で Ruby の `true`・`false` に変換できます。メソッドの登録は `InitVM_Object` に書いてください。")],
    answer: [
      diff("ruby/object.c", `
@@ -4403,6 +4403,12 @@
  *
  */
 
+static VALUE
+rb_obj_immediate_p(VALUE obj)
+{
+    return RBOOL(RB_SPECIAL_CONST_P(obj));
+}
+
 void
 InitVM_Object(void)
 {
@@ -4606,6 +4612,7 @@
     rb_define_method(rb_mKernel, "public_methods", rb_obj_public_methods, -1); /* in class.c */
     rb_define_method(rb_mKernel, "instance_variables", rb_obj_instance_variables, 0); /* in variable.c */
     rb_define_method(rb_mKernel, "instance_variable_get", rb_obj_ivar_get, 1);
+    rb_define_method(rb_mKernel, "immediate?", rb_obj_immediate_p, 0);
     rb_define_method(rb_mKernel, "instance_variable_set", rb_obj_ivar_set_m, 2);
     rb_define_method(rb_mKernel, "instance_variable_defined?", rb_obj_ivar_defined, 1);
     rb_define_method(rb_mKernel, "remove_instance_variable",`),
    ],
    spec: spec(`
RSpec.describe Object do
  describe "#immediate?" do
    context "Fixnum・シンボル・nil・true のとき" do
      it "true を返す" do
        expect([1, :sym, nil, true].map(&:immediate?)).to all(be(true))
      end
    end

    context "Fixnum に入らない整数のとき" do
      it "false を返す" do
        expect((2**30).immediate?).to be(false)
      end
    end

    context "Float のとき" do
      it "false を返す（wasm32 では flonum がない）" do
        expect(1.5.immediate?).to be(false)
      end
    end

    context "文字列や普通のオブジェクトのとき" do
      it "false を返す" do
        expect(["str", Object.new].map(&:immediate?)).to all(be(false))
      end
    end
  end
end`),
  },
  {
    slug: "array-second",
    title: "Array#at はどこにある？",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`first` と `at` で `source_location` の返り値がどう違うか確認します。"),
      rb(`
p Array.instance_method(:first).source_location
p Array.instance_method(:at).source_location`),
      p("2. {{array.c:2028|rb_ary_at(VALUE ary, VALUE pos)}} の先頭に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、どれで出力されるか確認します。"),
      c(`fprintf(stderr, "rb_ary_at called\\n");`),
      rb(`
p [1, 2, 3].at(1)
p [1, 2, 3][1]
p [1, 2, 3].dig(1)`),
      p("3. 手順 2 の行は残したまま、{{vm_insnhelper.c:3936|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前に次の 1 行を追加して `make` します。手順 2 と同じコードを実行し、どのメソッドが C 関数として呼ばれているか確認します。"),
      c(`fprintf(stderr, "cfunc %s\\n", rb_id2name(me->def->original_id));`),
      p("4. {{array.c:9044|rb_define_method(rb_cArray, \"at\", rb_ary_at, 1);}} の行を削除して `make` し、手順 2 と同じコードを実行して何が起きるか確認します。"),
    ],
    refs: [
      { title: "(3) 演習：メソッドの追加（Ruby Hack Challenge）", url: "https://github.com/ko1/rubyhackchallenge/blob/master/JA/3_practice.md" },
      { title: "rb_define_method（るりま）", url: "https://docs.ruby-lang.org/ja/latest/function/rb_define_method.html" },
      { title: "第 4 章「クラス」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/class.html" },
    ],
    task: [
      p("配列の 2 番目の要素を返す `Array#second` を実装してください。要素が 2 つ未満のときは `nil` を返します。"),
      rb(`
p [1, 2, 3].second #=> 2
p [1].second       #=> nil
p [].second        #=> nil`),
    ],
    hints: [
      note("メソッドの登録には `rb_define_method(クラス, \"名前\", 関数, 引数の数)` を使います。"),
      note("配列の要素は `rb_ary_entry(ary, i)` で取得できます。インデックスが範囲外のときは `nil`（`Qnil`）を返します。"),
    ],
    answer: [
      diff("ruby/array.c", `
@@ -9014,6 +9014,12 @@
  *  - #sum: Returns a sum of elements according to either <tt>+</tt> or a given block.
  */
 
+static VALUE
+ary_second(VALUE self)
+{
+    return rb_ary_entry(self, 1);
+}
+
 void
 Init_Array(void)
 {
@@ -9050,6 +9056,7 @@
     rb_define_method(rb_cArray, "intersect?", rb_ary_intersect_p, 1);
     rb_define_method(rb_cArray, "<<", rb_ary_push, 1);
     rb_define_method(rb_cArray, "push", rb_ary_push_m, -1);
+    rb_define_method(rb_cArray, "second", ary_second, 0);
     rb_define_alias(rb_cArray,  "append", "push");
     rb_define_method(rb_cArray, "pop", rb_ary_pop_m, -1);
     rb_define_method(rb_cArray, "shift", rb_ary_shift_m, -1);`),
    ],
    spec: spec(`
RSpec.describe Array do
  describe "#second" do
    context "要素が 2 つ以上のとき" do
      it "2 番目の要素を返す" do
        expect([1, 2, 3].second).to eq(2)
      end
    end

    context "要素が 1 つのとき" do
      it "nil を返す" do
        expect([1].second).to be_nil
      end
    end

    context "空のとき" do
      it "nil を返す" do
        expect([].second).to be_nil
      end
    end
  end
end`),
  },
  {
    slug: "integer-triple",
    title: "Integer#triple",
    body: [
      p("1. {{numeric.c:4304|rb_int_mul(VALUE x, VALUE y)}} の先頭に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、それぞれの式で何が出力されるか（または出力されないか）確認します。"),
      c(`fprintf(stderr, "rb_int_mul: %s\\n", FIXNUM_P(x) ? "Fixnum" : "Bignum");`),
      rb(`
p 7 * 3
p (2**70) * 3
p 7.send(:*, 3)`),
    ],
    refs: [
      { title: "How Ruby Encodes References - Ruby Tiny Objects Explained（AppFolio Engineering）", url: "https://engineering.appfolio.com/appfolio-engineering/2019/6/25/how-ruby-encodes-references-ruby-tiny-objects-explained" },
      { title: "Advent of YARV: Part 7 - Calling methods (2)（Kevin Newton）", url: "https://kddnewton.com/2022/12/07/advent-of-yarv-part-7.html" },
      { title: "YARV Maniacs 【第 9 回】 特化命令（るびま）", url: "https://magazine.rubyist.net/articles/0017/0017-YarvManiacs.html" },
    ],
    task: [
      p("レシーバを 3 倍した値を返す `Integer#triple` を実装してください。"),
      rb(`
p 7.triple       #=> 21
p(-5.triple)     #=> -15
p((2**70).triple) #=> 3541774862152233910272`),
    ],
    hints: [
      note("`rb_int_mul(x, y)` は `Integer` どうしの `x * y` を計算して返します。"),
      note("C の整数から Ruby の `Integer`（Fixnum）を作るには、`INT2FIX(42)` のように書きます。"),
    ],
    answer: [
      diff("ruby/numeric.c", `
@@ -6490,6 +6490,12 @@
  * - #step: Invokes the given block with the sequence of specified numbers.
  *
  */
+static VALUE
+int_triple(VALUE self)
+{
+    return rb_int_mul(self, INT2FIX(3));
+}
+
 void
 Init_Numeric(void)
 {
@@ -6557,6 +6563,7 @@
     rb_define_method(rb_cInteger, "+", rb_int_plus, 1);
     rb_define_method(rb_cInteger, "-", rb_int_minus, 1);
     rb_define_method(rb_cInteger, "*", rb_int_mul, 1);
+    rb_define_method(rb_cInteger, "triple", int_triple, 0);
     rb_define_method(rb_cInteger, "/", rb_int_div, 1);
     rb_define_method(rb_cInteger, "div", rb_int_idiv, 1);
     rb_define_method(rb_cInteger, "%", rb_int_modulo, 1);`),
    ],
    spec: spec(`
RSpec.describe Integer do
  describe "#triple" do
    context "正の数のとき" do
      it "3 倍にする" do
        expect(7.triple).to eq(21)
      end
    end

    context "負の数のとき" do
      it "3 倍にする" do
        expect(-5.triple).to eq(-15)
      end
    end

    context "Bignum のとき" do
      it "3 倍にする" do
        expect((2**70).triple).to eq(3 * 2**70)
      end
    end
  end
end`),
  },
  {
    slug: "string-shout",
    title: "String#shout",
    body: [
      p("1. {{string.c:10087|rb_str_upcase(int argc, VALUE *argv, VALUE str)}} の先頭に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、どれで出力されるか確認します。"),
      c(`fprintf(stderr, "rb_str_upcase called\\n");`),
      rb(`
p "a".upcase
p :a.upcase
p "a".capitalize`),
      p("2. {{vm_insnhelper.c:3936|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前に下の 1 行目を、{{vm_eval.c:166|val = (*cfunc->invoker)(recv, argc, argv, cfunc->func);}} の直前に 2 行目を追加して `make` します。`main.rb` に下のコードを書いて実行し、`inspect` がどちらの経路で出力されるか確認します。"),
      c(`
fprintf(stderr, "cfunc %s\\n", rb_id2name(me->def->original_id));
fprintf(stderr, "call0 %s\\n", rb_id2name(me->def->original_id));`),
      rb(`p "a"`),
    ],
    refs: [
      { title: "Advent of YARV: Part 6 - Calling methods (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/06/advent-of-yarv-part-6.html" },
      { title: "rb_funcall（るりま）", url: "https://docs.ruby-lang.org/ja/latest/function/rb_funcall.html" },
      { title: "第 15 章「メソッド」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/method.html" },
    ],
    task: [
      p("レシーバを大文字にして末尾に `!` を付けた新しい文字列を返す `String#shout` を実装してください。元の文字列は変更せず、サブクラスで `upcase` が再定義されている場合はそちらを使います。"),
      rb(`
s = "hello"
p s.shout #=> "HELLO!"
p s       #=> "hello"

class Loud < String
  def upcase = "LOUD"
end
p Loud.new("hello").shout #=> "LOUD!"`),
    ],
    hints: [
      note("C から Ruby のメソッドを呼ぶには `rb_funcall(recv, rb_intern(\"upcase\"), 0)` のように書きます。"),
      note("文字列の末尾に C の文字列を連結するには `rb_str_cat_cstr(str, \"?\")` のように書きます。"),
    ],
    answer: [
      diff("ruby/string.c", `
@@ -16353,6 +16353,14 @@
     return ST_CONTINUE;
 }
 
+static VALUE
+str_shout(VALUE self)
+{
+    VALUE result = rb_funcall(self, rb_intern("upcase"), 0);
+    rb_str_cat_cstr(result, "!");
+    return result;
+}
+
 void
 Init_String(void)
 {
@@ -16437,6 +16445,7 @@
     sym_fold       = ID2SYM(rb_intern_const("fold"));
 
     rb_define_method(rb_cString, "upcase", rb_str_upcase, -1);
+    rb_define_method(rb_cString, "shout", str_shout, 0);
     rb_define_method(rb_cString, "downcase", rb_str_downcase, -1);
     rb_define_method(rb_cString, "capitalize", rb_str_capitalize, -1);
     rb_define_method(rb_cString, "swapcase", rb_str_swapcase, -1);`),
    ],
    spec: spec(`
RSpec.describe String do
  describe "#shout" do
    it "大文字にして ! を付ける" do
      expect("hello".shout).to eq("HELLO!")
    end

    it "レシーバを変えない" do
      str = +"ruby"
      expect { str.shout }.not_to change { str }
    end

    context "upcase を再定義したサブクラスのとき" do
      it "再定義した upcase を使う" do
        loud = Class.new(String) { def upcase = "LOUD" }
        expect(loud.new("hello").shout).to eq("LOUD!")
      end
    end
  end
end`),
  },
  {
    slug: "hash-sum-values",
    title: "Hash#sum_values",
    body: [
      p("1. {{hash.c:3342|return ST_CONTINUE;}} を `return ST_STOP;` に書き換えて `make` し、`main.rb` に次のコードを書いて実行します。反復処理がどう変わるか確認します。"),
      rb(`
{ a: 1, b: 2, c: 3 }.each_value { |v| p v }
p({ a: 1, b: 2, c: 3 }.values)`),
    ],
    refs: [
      { title: "第 3 章「名前と名前表」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/name.html" },
      { title: "Hash#each_value（るりま）", url: "https://docs.ruby-lang.org/ja/latest/method/Hash/i/each_value.html" },
    ],
    task: [
      p("ハッシュに含まれるすべての値の合計を返す `Hash#sum_values` を実装してください。空のハッシュでは `0` を返します。"),
      rb(`
p({ a: 1, b: 2, c: 3 }.sum_values) #=> 6
p({ x: 1, y: 0.5 }.sum_values)     #=> 1.5
p({}.sum_values)                   #=> 0`),
    ],
    hints: [note("`rb_hash_foreach(hash, func, arg)` は、ハッシュの要素ごとにコールバック関数 `func(key, value, arg)` を呼び出します。")],
    answer: [
      diff("ruby/hash.c", `
@@ -7758,6 +7758,22 @@
  *
  */
 
+static int
+sum_values_i(VALUE key, VALUE value, VALUE arg)
+{
+    VALUE *sum = (VALUE *)arg;
+    *sum = rb_funcall(*sum, '+', 1, value);
+    return ST_CONTINUE;
+}
+
+static VALUE
+rb_hash_sum_values(VALUE hash)
+{
+    VALUE sum = INT2FIX(0);
+    rb_hash_foreach(hash, sum_values_i, (VALUE)&sum);
+    return sum;
+}
+
 void
 Init_Hash(void)
 {
@@ -7811,6 +7827,7 @@
     rb_define_method(rb_cHash, "transform_values!", rb_hash_transform_values_bang, 0);
 
     rb_define_method(rb_cHash, "keys", rb_hash_keys, 0);
+    rb_define_method(rb_cHash, "sum_values", rb_hash_sum_values, 0);
     rb_define_method(rb_cHash, "values", rb_hash_values, 0);
     rb_define_method(rb_cHash, "values_at", rb_hash_values_at, -1);
     rb_define_method(rb_cHash, "fetch_values", rb_hash_fetch_values, -1);`),
    ],
    spec: spec(`
RSpec.describe Hash do
  describe "#sum_values" do
    context "値が Integer のとき" do
      it "値の合計を返す" do
        expect({ a: 1, b: 2, c: 3 }.sum_values).to eq(6)
      end
    end

    context "空のとき" do
      it "0 を返す" do
        expect({}.sum_values).to eq(0)
      end
    end

    context "Float が混ざっているとき" do
      it "Float の合計を返す" do
        expect({ x: 1, y: 0.5 }.sum_values).to eq(1.5)
      end
    end
  end
end`),
  },
  {
    slug: "nil-to-s",
    title: "nil.to_s",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`nil.to_s` が返す文字列オブジェクトの性質を確認します。"),
      rb(`
p nil.to_s.frozen?
p nil.to_s.equal?(nil.to_s)
p "".equal?("")`),
      p("2. {{object.c:1429|rb_nil_to_s(VALUE obj)}} の先頭に次の 1 行を追加して `make` します。`main.rb` に下のコードを書いて実行し、どの式で出力されるか確認します。"),
      c(`fprintf(stderr, "rb_nil_to_s called\\n");`),
      rb(`
p nil.to_s
p "#{nil}"
p [1, nil].join
p nil.inspect`),
    ],
    refs: [
      { title: "Advent of YARV: Part 5 - Changing object types on the stack（Kevin Newton）", url: "https://kddnewton.com/2022/12/05/advent-of-yarv-part-5.html" },
      { title: "rb_str_new_cstr（るりま）", url: "https://docs.ruby-lang.org/ja/latest/function/rb_str_new_cstr.html" },
      { title: "第 2 章「オブジェクト」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/object.html" },
    ],
    task: [
      p("`nil.to_s` が `\"(nil)\"` を返すように変更してください。"),
      rb(`
p nil.to_s   #=> "(nil)"
p "x=#{nil}" #=> "x=(nil)"`),
    ],
    hints: [note("C の文字列から Ruby の `String` を作るには `rb_str_new_cstr(\"hoge\")` のように書きます。")],
    answer: [
      diff("ruby/object.c", `
@@ -1428,7 +1428,7 @@
 VALUE
 rb_nil_to_s(VALUE obj)
 {
-    return rb_cNilClass_to_s;
+    return rb_str_new_cstr("(nil)");
 }
 
 /*`),
    ],
    spec: spec(`
RSpec.describe NilClass do
  describe "#to_s" do
    it '"(nil)" を返す' do
      expect(nil.to_s).to eq("(nil)")
    end

    it "式展開にも使われる" do
      expect("x=#{nil}").to eq("x=(nil)")
    end
  end
end`),
  },
  {
    slug: "proc-kind",
    title: "Proc#kind",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。proc と lambda で `lambda?` の返り値や引数チェックがどう違うか確認します。"),
      rb(`
pr = proc { |a, b| [a, b] }
l = lambda { |a, b| [a, b] }
p pr.lambda?, l.lambda?
p pr.call(1)
p l.call(1)`),
      p("2. {{proc.c:827|return RBOOL(proc->header.is_lambda);}} を `return Qtrue;` に書き換えて `make` し、手順 1 と同じコードを実行します。どこが変わってどこが変わらないか確認します。"),
    ],
    refs: [
      { title: "手続きオブジェクトの挙動の詳細（るりま）", url: "https://docs.ruby-lang.org/ja/latest/doc/spec=2flambda_proc.html" },
      { title: "How Ruby Borrowed a Decades Old Idea From Lisp（Pat Shaughnessy）", url: "https://patshaughnessy.net/2012/9/18/how-ruby-borrowed-a-decades-old-idea-from-lisp" },
      { title: "第 16 章「ブロック」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/iterator.html" },
    ],
    task: [
      p("lambda なら `:lambda`、そうでなければ `:proc` を返す `Proc#kind` を実装してください。"),
      rb(`
p(-> {}.kind)                #=> :lambda
p proc {}.kind               #=> :proc
p method(:puts).to_proc.kind #=> :lambda`),
    ],
    hints: [note("シンボルは `ID2SYM(rb_intern(\"lambda\"))` で作れます。メソッドの登録は `Init_Proc` にある `\"lambda?\"` の近くに書いてください。")],
    answer: [
      diff("ruby/proc.c", `
@@ -5447,6 +5447,14 @@
  *
  */
 
+static VALUE
+proc_kind(VALUE self)
+{
+    rb_proc_t *proc;
+    GetProcPtr(self, proc);
+    return ID2SYM(rb_intern(proc->header.is_lambda ? "lambda" : "proc"));
+}
+
 void
 Init_Proc(void)
 {
@@ -5493,6 +5501,7 @@
     rb_define_method(rb_cProc, "to_s", proc_to_s, 0);
     rb_define_alias(rb_cProc, "inspect", "to_s");
     rb_define_method(rb_cProc, "lambda?", rb_proc_lambda_p, 0);
+    rb_define_method(rb_cProc, "kind", proc_kind, 0);
     rb_define_method(rb_cProc, "binding", proc_binding, 0);
     rb_define_method(rb_cProc, "curry", proc_curry, -1);
     rb_define_method(rb_cProc, "<<", proc_compose_to_left, 1);`),
    ],
    spec: spec(`
RSpec.describe Proc do
  describe "#kind" do
    context "lambda のとき" do
      it ":lambda を返す" do
        expect(-> {}.kind).to eq(:lambda)
      end
    end

    context "proc のとき" do
      it ":proc を返す" do
        expect(proc {}.kind).to eq(:proc)
      end
    end

    context "Method#to_proc で作ったとき" do
      it ":lambda を返す" do
        expect(method(:puts).to_proc.kind).to eq(:lambda)
      end
    end
  end
end`),
  },
  {
    slug: "attr-predicate",
    title: "Module#attr_predicate",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`attr_reader` で定義したメソッドと `def` で定義したメソッドで、`TracePoint` のイベントがどう違うか確認します。"),
      rb(`
class C
  attr_reader :x
  def y = @y
end

c = C.new
TracePoint.new(:call, :c_call) { |tp| p [tp.event, tp.method_id] }.enable { c.x; c.y }`),
    ],
    refs: [
      { title: "Understanding why attr_accessor in Ruby is faster than a regular method（Dmitry Tsepelev）", url: "https://dmitrytsepelev.dev/attr-accessor-in-ruby" },
      { title: "Feature #19708: Support attr_reader :foo?（Ruby Issue Tracking System）", url: "https://bugs.ruby-lang.org/issues/19708" },
      { title: "Advent of YARV: Part 6 - Calling methods (1)（Kevin Newton）", url: "https://kddnewton.com/2022/12/06/advent-of-yarv-part-6.html" },
    ],
    task: [
      p("インスタンス変数 `@名前` の値を返す `名前?` メソッドを定義する `Module#attr_predicate` を実装してください。戻り値は、定義したメソッド名（シンボル）の配列にします。"),
      rb(`
class User
  p attr_predicate(:admin, :guest) #=> [:admin?, :guest?]

  def initialize(admin)
    @admin = admin
  end
end

p User.new(true).admin? #=> true
p User.new(true).guest? #=> nil`),
    ],
    hints: [note("`rb_add_method` は `method.h` で宣言されているため、`object.c` に `#include \"method.h\"` を追加します。引数から ID を取得する処理は `attr_reader` と同じく `id_for_attr` が使えます。登録は `InitVM_Object` で行うため、関数はそれより前に定義してください。")],
    answer: [
      diff("ruby/object.c", `
@@ -4403,6 +4403,23 @@
  *
  */
 
+#include "method.h"
+
+static VALUE
+rb_mod_attr_predicate(int argc, VALUE *argv, VALUE klass)
+{
+    VALUE names = rb_ary_new2(argc);
+
+    for (int i = 0; i < argc; i++) {
+        ID id = id_for_attr(klass, argv[i]);
+        ID attriv = rb_intern_str(rb_sprintf("@%"PRIsVALUE, rb_id2str(id)));
+        ID pred = rb_intern_str(rb_sprintf("%"PRIsVALUE"?", rb_id2str(id)));
+        rb_add_method(klass, pred, VM_METHOD_TYPE_IVAR, (void *)attriv, METHOD_VISI_PUBLIC);
+        rb_ary_push(names, ID2SYM(pred));
+    }
+    return names;
+}
+
 void
 InitVM_Object(void)
 {
@@ -4661,6 +4678,7 @@
     rb_define_method(rb_cModule, "attr_reader", rb_mod_attr_reader, -1);
     rb_define_method(rb_cModule, "attr_writer", rb_mod_attr_writer, -1);
     rb_define_method(rb_cModule, "attr_accessor", rb_mod_attr_accessor, -1);
+    rb_define_method(rb_cModule, "attr_predicate", rb_mod_attr_predicate, -1);
 
     rb_define_alloc_func(rb_cModule, rb_module_s_alloc);
     rb_undef_method(rb_singleton_class(rb_cModule), "allocate");`),
    ],
    spec: spec(`
RSpec.describe Module do
  describe "#attr_predicate" do
    context "インスタンス変数が true のとき" do
      it "true を返す" do
        klass = Class.new do
          attr_predicate :admin

          def initialize
            @admin = true
          end
        end
        expect(klass.new.admin?).to be(true)
      end
    end

    context "インスタンス変数を設定していないとき" do
      it "nil を返す" do
        klass = Class.new { attr_predicate :admin }
        expect(klass.new.admin?).to be_nil
      end
    end

    context "名前を 2 つ渡したとき" do
      it "定義したメソッド名の配列を返す" do
        names = nil
        Class.new { names = attr_predicate(:admin, :guest) }
        expect(names).to eq(%i[admin? guest?])
      end
    end
  end
end`),
  },
  {
    slug: "define-method",
    title: "Module#define_private_method",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`private` の後ろで定義したメソッドと、外から `Foo.define_method` で定義したメソッドの可視性を確認します。"),
      rb(`
class Foo
  private
  def a = 1
  define_method(:b) { 2 }
end
Foo.define_method(:c) { 3 }

p Foo.private_method_defined?(:a)
p Foo.private_method_defined?(:b)
p Foo.private_method_defined?(:c)`),
      p("2. {{proc.c:3271|scope_visi = CREF_SCOPE_VISI(cref);}} の行を削除して `make` し、手順 1 と同じコードを実行します。どのメソッドの可視性が変わるか確認します。"),
    ],
    refs: [
      { title: "Bug #19749: Confirm correct behaviour when attaching private method with #define_method（Ruby Issue Tracking System）", url: "https://bugs.ruby-lang.org/issues/19749" },
      { title: "Module#private（るりま）", url: "https://docs.ruby-lang.org/ja/latest/method/Module/i/private.html" },
      { title: "第 14 章「コンテキスト」（Ruby ソースコード完全解説）", url: "https://i.loveruby.net/ja/rhg/book/module.html" },
    ],
    task: [
      p("`define_method` と同じ引数を受け取り、常に private メソッドとして定義する `Module#define_private_method` を実装してください。戻り値は、定義したメソッド名のシンボルにします。"),
      rb(`
class Vault
  p define_private_method(:secret) { 42 } #=> :secret

  def peek = secret
end

p Vault.new.peek   #=> 42
p Vault.new.secret #=> NoMethodError`),
    ],
    hints: [note("`define_method` は `Init_Proc` で登録されています。")],
    answer: [
      diff("ruby/proc.c", `
@@ -5447,6 +5447,13 @@
  *
  */
 
+static VALUE
+rb_mod_define_private_method(int argc, VALUE *argv, VALUE mod)
+{
+    const rb_scope_visibility_t scope_visi = {METHOD_VISI_PRIVATE, FALSE};
+    return rb_mod_define_method_with_visibility(argc, argv, mod, &scope_visi);
+}
+
 void
 Init_Proc(void)
 {
@@ -5576,6 +5583,7 @@
     rb_define_method(rb_cModule, "instance_method", rb_mod_instance_method, 1);
     rb_define_method(rb_cModule, "public_instance_method", rb_mod_public_instance_method, 1);
     rb_define_method(rb_cModule, "define_method", rb_mod_define_method, -1);
+    rb_define_method(rb_cModule, "define_private_method", rb_mod_define_private_method, -1);
 
     /* Kernel */
     rb_define_method(rb_mKernel, "define_singleton_method", rb_obj_define_method, -1);`),
    ],
    spec: spec(`
RSpec.describe Module do
  describe "#define_private_method" do
    context "ブロックを渡したとき" do
      it "private のメソッドを定義する" do
        klass = Class.new { define_private_method(:secret) { 42 } }
        expect(klass.private_method_defined?(:secret)).to be(true)
      end
    end

    context "定義したメソッドを外から呼んだとき" do
      it "NoMethodError になる" do
        klass = Class.new { define_private_method(:secret) { 42 } }
        expect { klass.new.secret }.to raise_error(NoMethodError)
      end
    end

    context "定義したとき" do
      it "メソッド名のシンボルを返す" do
        name = nil
        Class.new { name = define_private_method(:secret) { 42 } }
        expect(name).to eq(:secret)
      end
    end
  end
end`),
  },
  {
    slug: "kernel-try",
    title: "Kernel#try",
    body: [
      p("1. `main.rb` に次のコードを書いて実行します。`Array#flatten` や `Array()` が内部でどの変換メソッドの存在を確認しているか見てみます。"),
      rb(`
o = Object.new
def o.respond_to_missing?(name, include_private)
  puts "respond_to_missing? #{name}"
  false
end

p [o].flatten
p Array(o)`),
    ],
    refs: [
      { title: "Bug #11465: Array#flatten calls to_ary on objects with method_missing even if respond_to_missing?(:to_ary) returns false（Ruby Issue Tracking System）", url: "https://bugs.ruby-lang.org/issues/11465" },
      { title: "Implicit Conversions（Ruby 公式ドキュメント）", url: "https://docs.ruby-lang.org/en/4.0/language/implicit_conversion_rdoc.html" },
      { title: "Object#respond_to_missing?（るりま）", url: "https://docs.ruby-lang.org/ja/latest/method/Object/i/respond_to_missing=3f.html" },
    ],
    task: [
      p("指定されたメソッドが存在すればそれを呼び出した結果を返し、存在しなければ `nil` を返す `Kernel#try` を実装してください。"),
      rb(`
p "ruby".try(:upcase)      #=> "RUBY"
p 1.try(:+, 2)             #=> 3
p nil.try(:no_such_method) #=> nil`),
    ],
    hints: [note("`vm_eval.c` の `rb_check_funcall(recv, mid, argc, argv)` は、メソッドを呼べない場合に `Qundef` を返します。`Qundef` かどうかは `UNDEF_P(v)` で判定できます。登録は `Init_vm_eval` の `\"public_send\"` の近くに書いてください。")],
    answer: [
      diff("ruby/vm_eval.c", `
@@ -2967,6 +2967,14 @@
     return (struct vm_ifunc *)ifunc;
 }
 
+static VALUE
+rb_obj_try(int argc, VALUE *argv, VALUE self)
+{
+    rb_check_arity(argc, 1, UNLIMITED_ARGUMENTS);
+    VALUE result = rb_check_funcall(self, rb_to_id(argv[0]), argc - 1, argv + 1);
+    return UNDEF_P(result) ? Qnil : result;
+}
+
 void
 Init_vm_eval(void)
 {
@@ -2992,6 +3000,7 @@
     rb_define_method(rb_mKernel, "send", rb_f_send, -1);
 #endif
     rb_define_method(rb_mKernel, "public_send", rb_f_public_send, -1);
+    rb_define_method(rb_mKernel, "try", rb_obj_try, -1);
 
     rb_define_method(rb_cModule, "module_exec", rb_mod_module_exec_internal, -1);
     rb_define_method(rb_cModule, "class_exec", rb_mod_module_exec_internal, -1);`),
    ],
    spec: spec(`
RSpec.describe Kernel do
  describe "#try" do
    context "メソッドがあるとき" do
      it "呼んだ結果を返す" do
        expect("ruby".try(:upcase)).to eq("RUBY")
      end
    end

    context "引数を渡したとき" do
      it "引数ごと渡して呼ぶ" do
        expect(1.try(:+, 2)).to eq(3)
      end
    end

    context "メソッドがないとき" do
      it "nil を返す" do
        expect(nil.try(:no_such_method)).to be_nil
      end
    end
  end
end`),
  },
  {
    slug: "free",
    title: "Playground",
    body: [
      p("課題はありません。どのファイルも自由に書き換えて試せます。"),
    ],
  },
];

export const lessonBySlug = (slug: string) => lessons.find((l) => l.slug === slug);
