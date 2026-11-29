CC = clang
CFLAGS = --target=wasm32-wasip1 -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_MMAN -D_WASI_EMULATED_GETPID \
	-D_WASI_EMULATED_PROCESS_CLOCKS -DRUBY_EXPORT -DPRISM_XALLOCATOR -fno-strict-overflow -fdeclspec \
	-std=gnu23 -fPIC -fvisibility=default -O0 -Wall -Wextra -Wextra-tokens -Wdeprecated-declarations \
	-Wdivision-by-zero -Wimplicit-function-declaration -Wimplicit-int -Wpointer-arith -Wwrite-strings \
	-Wold-style-definition -Wmissing-noreturn -Wno-cast-function-type -Wno-long-long \
	-Wno-missing-field-initializers -Wno-overlength-strings -Wno-tautological-compare \
	-Wno-unused-parameter -Wno-unused-value -Wunused-variable -Wno-constant-logical-operand \
	-Wno-parentheses-equality -Wno-self-assign -Wmisleading-indentation -Wshorten-64-to-32 -Wundef \
	-fno-color-diagnostics
BCFLAGS = --target=wasm32-wasip1 -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_MMAN -D_WASI_EMULATED_GETPID \
	-D_WASI_EMULATED_PROCESS_CLOCKS -DRUBY_EXPORT -DPRISM_XALLOCATOR -fno-strict-overflow -fdeclspec \
	-std=gnu23 -fPIC -fvisibility=default -O1 -Wall -Wextra -Wextra-tokens -Wdeprecated-declarations \
	-Wdivision-by-zero -Wimplicit-function-declaration -Wimplicit-int -Wpointer-arith -Wwrite-strings \
	-Wold-style-definition -Wmissing-noreturn -Wno-cast-function-type -Wno-long-long \
	-Wno-missing-field-initializers -Wno-overlength-strings -Wno-tautological-compare \
	-Wno-unused-parameter -Wno-unused-value -Wunused-variable -Wno-constant-logical-operand \
	-Wno-parentheses-equality -Wno-self-assign -Wmisleading-indentation -Wshorten-64-to-32 -Wundef \
	-Xclang -disable-llvm-passes -fno-color-diagnostics
BCFLAGS_OPT = --target=wasm32-wasip1 -D_WASI_EMULATED_SIGNAL -D_WASI_EMULATED_MMAN -D_WASI_EMULATED_GETPID \
	-D_WASI_EMULATED_PROCESS_CLOCKS -DRUBY_EXPORT -DPRISM_XALLOCATOR -fno-strict-overflow -fdeclspec \
	-std=gnu23 -fPIC -fvisibility=default -O1 -Wall -Wextra -Wextra-tokens -Wdeprecated-declarations \
	-Wdivision-by-zero -Wimplicit-function-declaration -Wimplicit-int -Wpointer-arith -Wwrite-strings \
	-Wold-style-definition -Wmissing-noreturn -Wno-cast-function-type -Wno-long-long \
	-Wno-missing-field-initializers -Wno-overlength-strings -Wno-tautological-compare \
	-Wno-unused-parameter -Wno-unused-value -Wunused-variable -Wno-constant-logical-operand \
	-Wno-parentheses-equality -Wno-self-assign -Wmisleading-indentation -Wshorten-64-to-32 -Wundef \
	-fno-color-diagnostics
INCFLAGS = -Ibuild -Ibuild/.ext/include/wasm32-wasi -Ibuild/.ext/include -Iruby/include -Iruby -Iruby/prism \
	-Iruby/enc/unicode/17.0.0
IRFLAGS = --target=wasm32-wasip1 -fPIC -O1
IRFLAGS_PREOPT = --target=wasm32-wasip1 -fPIC -O1 -Xclang -disable-llvm-passes
IRFLAGS_O0 = --target=wasm32-wasip1 -fPIC -O0
LDFLAGS = --target=wasm32-wasip1 -shared -Wl,--experimental-pic -Wl,--unresolved-symbols=import-dynamic
WASMOPT = wasm-opt
WASMOPTFLAGS = --asyncify --pass-arg=asyncify-import-globals -g

EDIT_LIBS = out/libruby-version.so out/libruby-array.so out/libruby-numeric.so out/libruby-hash.so out/libruby-object.so out/libruby-range.so out/libruby-time.so out/libruby-proc.so out/libruby-class.so
STRING_LIBS = out/libruby-string.0.so out/libruby-string.1.so out/libruby-string.2.so out/libruby-string.3.so out/libruby-string.4.so out/libruby-string.5.so out/libruby-string.6.so out/libruby-string.7.so
VM_LIBS = out/libruby-vm.0.so out/libruby-vm.1.so out/libruby-vm.2.so out/libruby-vm.3.so out/libruby-vm.4.so out/libruby-vm.5.so out/libruby-vm.6.so out/libruby-vm.7.so
PRISM_LIBS = out/libruby-prism.0.so out/libruby-prism.1.so out/libruby-prism.2.so out/libruby-prism.3.so out/libruby-prism.4.so out/libruby-prism.5.so out/libruby-prism.6.so out/libruby-prism.7.so
COMPILE_LIBS = out/libruby-compile.0.so out/libruby-compile.1.so out/libruby-compile.2.so out/libruby-compile.3.so out/libruby-compile.4.so out/libruby-compile.5.so out/libruby-compile.6.so out/libruby-compile.7.so

MAKEFLAGS += -j4

.PHONY: all
.SECONDARY:

all: $(EDIT_LIBS) $(STRING_LIBS) $(VM_LIBS) $(PRISM_LIBS) $(COMPILE_LIBS)

out/libruby-string.%.so: out/string.bc.%
	$(CC) $(IRFLAGS_O0) -c -x ir $< -o out/string.bc.$*.o
	$(CC) $(LDFLAGS) out/string.bc.$*.o -o $@
	$(WASMOPT) $(WASMOPTFLAGS) $@ -o $@

out/libruby-vm.%.so: out/vm.bc.%
	$(CC) $(IRFLAGS_PREOPT) -c -x ir $< -o out/vm.bc.$*.o
	$(CC) $(LDFLAGS) out/vm.bc.$*.o -o $@
	$(WASMOPT) -O1 $(WASMOPTFLAGS) $@ -o $@

out/libruby-prism.%.so: out/prism/prism.bc.%
	$(CC) $(IRFLAGS) -c -x ir $< -o out/prism/prism.bc.$*.o
	$(CC) $(LDFLAGS) out/prism/prism.bc.$*.o -o $@
	$(WASMOPT) -O1 $(WASMOPTFLAGS) $@ -o $@

out/libruby-compile.%.so: out/compile.bc.%
	$(CC) $(IRFLAGS) -c -x ir $< -o out/compile.bc.$*.o
	$(CC) $(LDFLAGS) out/compile.bc.$*.o -o $@
	$(WASMOPT) -O1 $(WASMOPTFLAGS) $@ -o $@

out/libruby-%.so: out/%.o
	$(CC) $(LDFLAGS) $< -o $@
	$(WASMOPT) $(WASMOPTFLAGS) $@ -o $@

out/vm.bc: ruby/vm.c
	$(CC) $(BCFLAGS_OPT) $(INCFLAGS) -emit-llvm -c ruby/vm.c -o $@

out/vm.bc: ruby/vm_eval.c ruby/vm_method.c ruby/vm_insnhelper.c build/vm.inc
out/compile.bc: ruby/prism_compile.c

out/%.o: ruby/%.c
	$(CC) $(CFLAGS) $(INCFLAGS) -c $< -o $@

# 大きなソースは bitcode を llvm-split で 8 分割し、変更があったパートだけ並列に機械語化・asyncify する。
# vm.c はインライン展開を効かせて Asyncify のスタック消費を抑えるため、分割前に -O1 を通す。
# 分けたものは別々の共有ライブラリにする。そのため llvm-split は、外に出したシンボルを hidden にしない（--default-visibility）
out/%.bc: ruby/%.c
	$(CC) $(BCFLAGS) $(INCFLAGS) -emit-llvm -c $< -o $@

out/%.bc.0 out/%.bc.1 out/%.bc.2 out/%.bc.3 out/%.bc.4 out/%.bc.5 out/%.bc.6 out/%.bc.7: out/%.bc
	llvm-split --default-visibility -j 8 -o out/$*.bc. $<
