#include "plot.hpp"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <filesystem>

#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"

namespace dsa {
namespace {

// Classic 5x7 font, ASCII 32..126, column-major (bit 0 = top row).
const std::uint8_t kFont[95][5] = {
    {0x00,0x00,0x00,0x00,0x00},{0x00,0x00,0x5F,0x00,0x00},{0x00,0x07,0x00,0x07,0x00},
    {0x14,0x7F,0x14,0x7F,0x14},{0x24,0x2A,0x7F,0x2A,0x12},{0x23,0x13,0x08,0x64,0x62},
    {0x36,0x49,0x56,0x20,0x50},{0x00,0x08,0x07,0x03,0x00},{0x00,0x1C,0x22,0x41,0x00},
    {0x00,0x41,0x22,0x1C,0x00},{0x2A,0x1C,0x7F,0x1C,0x2A},{0x08,0x08,0x3E,0x08,0x08},
    {0x00,0x80,0x70,0x30,0x00},{0x08,0x08,0x08,0x08,0x08},{0x00,0x00,0x60,0x60,0x00},
    {0x20,0x10,0x08,0x04,0x02},{0x3E,0x51,0x49,0x45,0x3E},{0x00,0x42,0x7F,0x40,0x00},
    {0x72,0x49,0x49,0x49,0x46},{0x21,0x41,0x49,0x4D,0x33},{0x18,0x14,0x12,0x7F,0x10},
    {0x27,0x45,0x45,0x45,0x39},{0x3C,0x4A,0x49,0x49,0x31},{0x41,0x21,0x11,0x09,0x07},
    {0x36,0x49,0x49,0x49,0x36},{0x46,0x49,0x49,0x29,0x1E},{0x00,0x00,0x14,0x00,0x00},
    {0x00,0x40,0x34,0x00,0x00},{0x00,0x08,0x14,0x22,0x41},{0x14,0x14,0x14,0x14,0x14},
    {0x00,0x41,0x22,0x14,0x08},{0x02,0x01,0x59,0x09,0x06},{0x3E,0x41,0x5D,0x59,0x4E},
    {0x7C,0x12,0x11,0x12,0x7C},{0x7F,0x49,0x49,0x49,0x36},{0x3E,0x41,0x41,0x41,0x22},
    {0x7F,0x41,0x41,0x41,0x3E},{0x7F,0x49,0x49,0x49,0x41},{0x7F,0x09,0x09,0x09,0x01},
    {0x3E,0x41,0x41,0x51,0x73},{0x7F,0x08,0x08,0x08,0x7F},{0x00,0x41,0x7F,0x41,0x00},
    {0x20,0x40,0x41,0x3F,0x01},{0x7F,0x08,0x14,0x22,0x41},{0x7F,0x40,0x40,0x40,0x40},
    {0x7F,0x02,0x1C,0x02,0x7F},{0x7F,0x04,0x08,0x10,0x7F},{0x3E,0x41,0x41,0x41,0x3E},
    {0x7F,0x09,0x09,0x09,0x06},{0x3E,0x41,0x51,0x21,0x5E},{0x7F,0x09,0x19,0x29,0x46},
    {0x26,0x49,0x49,0x49,0x32},{0x03,0x01,0x7F,0x01,0x03},{0x3F,0x40,0x40,0x40,0x3F},
    {0x1F,0x20,0x40,0x20,0x1F},{0x3F,0x40,0x38,0x40,0x3F},{0x63,0x14,0x08,0x14,0x63},
    {0x03,0x04,0x78,0x04,0x03},{0x61,0x59,0x49,0x4D,0x43},{0x00,0x7F,0x41,0x41,0x41},
    {0x02,0x04,0x08,0x10,0x20},{0x00,0x41,0x41,0x41,0x7F},{0x04,0x02,0x01,0x02,0x04},
    {0x40,0x40,0x40,0x40,0x40},{0x00,0x03,0x07,0x08,0x00},{0x20,0x54,0x54,0x78,0x40},
    {0x7F,0x28,0x44,0x44,0x38},{0x38,0x44,0x44,0x44,0x28},{0x38,0x44,0x44,0x28,0x7F},
    {0x38,0x54,0x54,0x54,0x18},{0x00,0x08,0x7E,0x09,0x02},{0x18,0xA4,0xA4,0x9C,0x78},
    {0x7F,0x08,0x04,0x04,0x78},{0x00,0x44,0x7D,0x40,0x00},{0x20,0x40,0x40,0x3D,0x00},
    {0x7F,0x10,0x28,0x44,0x00},{0x00,0x41,0x7F,0x40,0x00},{0x7C,0x04,0x78,0x04,0x78},
    {0x7C,0x08,0x04,0x04,0x78},{0x38,0x44,0x44,0x44,0x38},{0xFC,0x18,0x24,0x24,0x18},
    {0x18,0x24,0x24,0x18,0xFC},{0x7C,0x08,0x04,0x04,0x08},{0x48,0x54,0x54,0x54,0x24},
    {0x04,0x04,0x3F,0x44,0x24},{0x3C,0x40,0x40,0x20,0x7C},{0x1C,0x20,0x40,0x20,0x1C},
    {0x3C,0x40,0x30,0x40,0x3C},{0x44,0x28,0x10,0x28,0x44},{0x4C,0x90,0x90,0x90,0x7C},
    {0x44,0x64,0x54,0x4C,0x44},{0x00,0x08,0x36,0x41,0x00},{0x00,0x00,0x77,0x00,0x00},
    {0x00,0x41,0x36,0x08,0x00},{0x02,0x01,0x02,0x04,0x02}};

class Canvas {
 public:
  Canvas(int w, int h) : w_(w), h_(h), px_(std::size_t(w) * h * 3, 255) {}

  void set(int x, int y, std::uint32_t c) {
    if (x < 0 || y < 0 || x >= w_ || y >= h_) return;
    std::uint8_t* p = &px_[(std::size_t(y) * w_ + x) * 3];
    p[0] = std::uint8_t(c >> 16 & 255);
    p[1] = std::uint8_t(c >> 8 & 255);
    p[2] = std::uint8_t(c & 255);
  }
  void rect(int x0, int y0, int x1, int y1, std::uint32_t c) {
    for (int y = y0; y <= y1; ++y)
      for (int x = x0; x <= x1; ++x) set(x, y, c);
  }
  // dash > 0: alternate `dash` pixels on / `dash` pixels off (per segment).
  void line(double x0, double y0, double x1, double y1, std::uint32_t c, int thick = 1, int dash = 0) {
    const double dx = x1 - x0, dy = y1 - y0;
    const int steps = std::max(1, int(std::max(std::fabs(dx), std::fabs(dy)) * 2));
    for (int i = 0; i <= steps; ++i) {
      if (dash > 0 && (i / 2 / dash) % 2 == 1) continue;
      const double t = double(i) / steps;
      const int x = int(std::lround(x0 + dx * t)), y = int(std::lround(y0 + dy * t));
      for (int a = -(thick / 2); a <= thick / 2; ++a)
        for (int b = -(thick / 2); b <= thick / 2; ++b) set(x + a, y + b, c);
    }
  }
  void marker(char m, int cx, int cy, std::uint32_t c, int r = 4) {
    switch (m) {
      case 'o':
        for (int y = -r; y <= r; ++y)
          for (int x = -r; x <= r; ++x)
            if (x * x + y * y <= r * r) set(cx + x, cy + y, c);
        break;
      case 's': rect(cx - r + 1, cy - r + 1, cx + r - 1, cy + r - 1, c); break;
      case '^':
        for (int y = -r; y <= r; ++y) {
          const int half = (y + r) / 2;
          for (int x = -half; x <= half; ++x) set(cx + x, cy + y, c);
        }
        break;
      default: break;
    }
  }
  static int text_width(const std::string& s, int scale) { return int(s.size()) * 6 * scale; }
  void text(int x, int y, const std::string& s, std::uint32_t c, int scale = 2) {
    for (char ch : s) {
      if (ch >= 32 && ch <= 126) {
        const std::uint8_t* g = kFont[ch - 32];
        for (int col = 0; col < 5; ++col)
          for (int row = 0; row < 8; ++row)
            if (g[col] >> row & 1)
              rect(x + col * scale, y + row * scale,
                   x + col * scale + scale - 1, y + row * scale + scale - 1, c);
      }
      x += 6 * scale;
    }
  }
  // Text rotated 90 degrees counter-clockwise; (x, y) = bottom-left of the string.
  void text_vertical(int x, int y, const std::string& s, std::uint32_t c, int scale = 2) {
    for (char ch : s) {
      if (ch >= 32 && ch <= 126) {
        const std::uint8_t* g = kFont[ch - 32];
        for (int col = 0; col < 5; ++col)
          for (int row = 0; row < 8; ++row)
            if (g[col] >> row & 1)
              rect(x + row * scale, y - col * scale - scale + 1,
                   x + row * scale + scale - 1, y - col * scale, c);
      }
      y -= 6 * scale;
    }
  }
  bool write(const std::string& path) const {
    return stbi_write_png(path.c_str(), w_, h_, 3, px_.data(), w_ * 3) != 0;
  }

 private:
  int w_, h_;
  std::vector<std::uint8_t> px_;
};

struct Axis {
  double lo, hi;
  bool log;
  double map(double v) const {
    if (log)
      return (std::log10(std::max(v, 1e-300)) - std::log10(lo)) / (std::log10(hi) - std::log10(lo));
    return (v - lo) / (hi - lo);
  }
};

std::string fmt_tick(double v) {
  char buf[32];
  const double a = std::fabs(v);
  if (a != 0 && (a >= 1e9 || a < 1e-2)) std::snprintf(buf, sizeof buf, "%.0e", v);
  else if (a >= 100 || v == std::floor(v)) std::snprintf(buf, sizeof buf, "%.0f", v);
  else std::snprintf(buf, sizeof buf, "%.3g", v);
  return buf;
}

// Tick values: decades for log axes, "nice" steps for linear ones.
std::vector<double> ticks(const Axis& ax) {
  std::vector<double> t;
  if (ax.log) {
    for (int e = int(std::floor(std::log10(ax.lo))); e <= int(std::ceil(std::log10(ax.hi))); ++e) {
      const double v = std::pow(10.0, e);
      if (v >= ax.lo * 0.999 && v <= ax.hi * 1.001) t.push_back(v);
    }
    return t;
  }
  const double span = ax.hi - ax.lo;
  const double raw = span / 6, mag = std::pow(10.0, std::floor(std::log10(raw)));
  const double step = (raw / mag < 1.5 ? 1 : raw / mag < 3.5 ? 2 : raw / mag < 7.5 ? 5 : 10) * mag;
  for (double v = std::ceil(ax.lo / step) * step; v <= ax.hi + step * 1e-9; v += step) t.push_back(v);
  return t;
}

Axis fit(double lo, double hi, bool log) {
  if (log) {
    lo = std::pow(10.0, std::floor(std::log10(lo)));
    hi = std::pow(10.0, std::ceil(std::log10(hi)));
    if (lo == hi) hi *= 10;
  } else {
    if (!(hi > lo)) { lo -= 0.5; hi += 0.5; }
    const double pad = (hi - lo) * 0.05;
    lo = (lo >= 0 && lo - pad < 0) ? 0 : lo - pad;
    hi += pad;
  }
  return {lo, hi, log};
}

}  // namespace

std::uint32_t palette(std::size_t i) {
  static const std::uint32_t p[] = {0x1f77b4, 0xff7f0e, 0x2ca02c, 0xd62728, 0x9467bd,
                                    0x8c564b, 0xe377c2, 0x7f7f7f, 0xbcbd22, 0x17becf};
  return p[i % 10];
}

bool save_png(const Chart& ch, const std::string& path, int W, int H) {
  double xlo = 1e300, xhi = -1e300, ylo = 1e300, yhi = -1e300;
  for (const auto& s : ch.series)
    for (const auto& [x, y] : s.pts) {
      if ((ch.log_x && x <= 0) || (ch.log_y && y <= 0)) continue;
      xlo = std::min(xlo, x); xhi = std::max(xhi, x);
      ylo = std::min(ylo, y); yhi = std::max(yhi, y);
    }
  if (xlo > xhi) { xlo = ylo = 1; xhi = yhi = 10; }
  const Axis ax = fit(xlo, xhi, ch.log_x), ay = fit(ylo, yhi, ch.log_y);

  Canvas cv(W, H);
  const int L = 105, R = W - 30, T = 50, B = H - 70;  // plot-area pixel box
  auto px = [&](double x) { return L + ax.map(x) * (R - L); };
  auto py = [&](double y) { return B - ay.map(y) * (B - T); };
  const std::uint32_t grid = 0xe0e0e0, ink = 0x222222;

  for (double t : ticks(ax)) {
    const int x = int(px(t));
    cv.line(x, T, x, B, grid);
    const std::string s = fmt_tick(t);
    cv.text(x - Canvas::text_width(s, 2) / 2, B + 8, s, ink);
  }
  for (double t : ticks(ay)) {
    const int y = int(py(t));
    cv.line(L, y, R, y, grid);
    const std::string s = fmt_tick(t);
    cv.text(L - 8 - Canvas::text_width(s, 2), y - 7, s, ink);
  }
  cv.line(L, T, L, B, ink); cv.line(L, B, R, B, ink);
  cv.line(L, T, R, T, ink); cv.line(R, T, R, B, ink);

  for (const auto& s : ch.series) {
    std::vector<std::pair<double, double>> pts;
    for (const auto& [x, y] : s.pts)
      if (!((ch.log_x && x <= 0) || (ch.log_y && y <= 0))) pts.push_back({px(x), py(y)});
    for (std::size_t i = 1; s.connect && i < pts.size(); ++i)
      cv.line(pts[i - 1].first, pts[i - 1].second, pts[i].first, pts[i].second, s.color, 2,
              s.dashed ? 6 : 0);
    if (s.marker)
      for (auto [x, y] : pts) cv.marker(s.marker, int(x), int(y), s.color, s.marker_size);
  }

  cv.text((L + R) / 2 - Canvas::text_width(ch.title, 2) / 2, 14, ch.title, ink);
  cv.text((L + R) / 2 - Canvas::text_width(ch.xlabel, 2) / 2, H - 28, ch.xlabel, ink);
  cv.text_vertical(14, (T + B) / 2 + Canvas::text_width(ch.ylabel, 2) / 2, ch.ylabel, ink);

  // Legend, top-left inside the plot area.
  int ly = T + 10;
  for (const auto& s : ch.series) {
    if (s.label.empty()) continue;
    const int lw = Canvas::text_width(s.label, 2);
    cv.rect(L + 8, ly - 4, L + 8 + 30 + lw + 24, ly + 18, 0xffffff);
    cv.line(L + 14, ly + 7, L + 38, ly + 7, s.color, 2, s.dashed ? 4 : 0);
    if (s.marker) cv.marker(s.marker, L + 26, ly + 7, s.color);
    cv.text(L + 46, ly, s.label, ink);
    ly += 24;
  }

  std::error_code ec;
  const auto parent = std::filesystem::path(path).parent_path();
  if (!parent.empty()) std::filesystem::create_directories(parent, ec);
  return cv.write(path);
}

}  // namespace dsa
