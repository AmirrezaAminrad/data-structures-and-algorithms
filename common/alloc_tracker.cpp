#include "alloc_tracker.hpp"

#include <cstdlib>
#include <new>

namespace {
std::size_t g_current = 0, g_peak = 0;
constexpr std::size_t kHeader = 16;  // keeps 16-byte alignment, stores the block size
}  // namespace

namespace dsa::alloc {
std::size_t current() { return g_current; }
std::size_t peak() { return g_peak; }
void reset_peak() { g_peak = g_current; }
}  // namespace dsa::alloc

void* operator new(std::size_t n) {
  void* p = std::malloc(n + kHeader);
  if (!p) throw std::bad_alloc();
  *static_cast<std::size_t*>(p) = n;
  g_current += n;
  if (g_current > g_peak) g_peak = g_current;
  return static_cast<char*>(p) + kHeader;
}
void operator delete(void* p) noexcept {
  if (!p) return;
  void* base = static_cast<char*>(p) - kHeader;
  g_current -= *static_cast<std::size_t*>(base);
  std::free(base);
}
// Every new/delete flavour must route through the same header scheme, or
// libstdc++ internals that use the nothrow/array forms would corrupt the heap.
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }
void* operator new[](std::size_t n) { return operator new(n); }
void* operator new(std::size_t n, const std::nothrow_t&) noexcept {
  try { return operator new(n); } catch (...) { return nullptr; }
}
void* operator new[](std::size_t n, const std::nothrow_t&) noexcept {
  try { return operator new(n); } catch (...) { return nullptr; }
}
void operator delete[](void* p) noexcept { operator delete(p); }
void operator delete[](void* p, std::size_t) noexcept { operator delete(p); }
void operator delete(void* p, const std::nothrow_t&) noexcept { operator delete(p); }
void operator delete[](void* p, const std::nothrow_t&) noexcept { operator delete(p); }
