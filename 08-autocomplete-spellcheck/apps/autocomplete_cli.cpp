// Command-line front end:   autocomplete_cli hel wrold teh recieve
// (reads queries from stdin, one per line, when run without arguments).
#include <cstdio>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>

#include "autocomplete.hpp"

namespace {
void answer(const ac::Dictionary& dict, const std::string& q) {
  const ac::Suggestion s = ac::suggest(dict, q);
  std::printf("%s  [%s, %zu words start with it]\n", q.c_str(), ac::status_name(s.status), s.matches);
  if (!s.items.empty()) {
    std::printf("  complete:");
    for (const auto& w : s.items) std::printf(" %s", w.c_str());
    std::printf("\n");
  }
  if (!s.corrections.empty()) {
    std::printf("  did you mean:");
    for (const auto& c : s.corrections) std::printf(" %s(%d)", c.word.c_str(), c.dist);
    std::printf("\n");
  }
}
}  // namespace

int main(int argc, char** argv) {
  std::ifstream f(std::string(AC_PROJECT_DIR) + "/data/google-10000-english-usa.txt", std::ios::binary);
  if (!f) { std::fprintf(stderr, "word list not found\n"); return 1; }
  const ac::Dictionary dict = ac::Dictionary::from_text(
      std::string(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>()));
  if (argc > 1) {
    for (int i = 1; i < argc; ++i) answer(dict, argv[i]);
  } else {
    std::string line;
    while (std::getline(std::cin, line)) answer(dict, line);
  }
}
