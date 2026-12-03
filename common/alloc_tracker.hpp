// Heap-usage tracking via replacement global operator new/delete (stands in
// for Python's tracemalloc). Link the `dsa_alloc_tracker` target into an
// executable to enable it; everything allocated through new/delete is counted.
#pragma once
#include <cstddef>

namespace dsa::alloc {

std::size_t current();   // bytes currently allocated
std::size_t peak();      // high-water mark since the last reset_peak()
void reset_peak();       // peak := current

// Peak *extra* bytes allocated while f() runs.
template <class F>
std::size_t peak_extra(F&& f) {
  reset_peak();
  const std::size_t base = current();
  f();
  return peak() - base;
}

}  // namespace dsa::alloc
