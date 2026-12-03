#pragma once
#include <chrono>

namespace dsa {

// Seconds taken by f(), measured with the steady clock.
template <class F>
double time_seconds(F&& f) {
  auto t0 = std::chrono::steady_clock::now();
  f();
  return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
}

}  // namespace dsa
