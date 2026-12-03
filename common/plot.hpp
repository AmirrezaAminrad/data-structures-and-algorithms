// Minimal line-chart renderer: software rasteriser + built-in 5x7 font,
// written to PNG through stb_image_write. ASCII text only.
#pragma once
#include <cstdint>
#include <string>
#include <utility>
#include <vector>

namespace dsa {

struct Series {
  std::string label;
  std::vector<std::pair<double, double>> pts;
  std::uint32_t color = 0x1f77b4;  // 0xRRGGBB
  char marker = 'o';               // 'o' circle, 's' square, '^' triangle, 0 none
  bool dashed = false;             // draw the connecting line dashed
  bool connect = true;             // false: markers only (scatter)
  int marker_size = 4;             // marker radius in pixels
};

struct Chart {
  std::string title, xlabel, ylabel;
  bool log_x = false, log_y = false;
  std::vector<Series> series;
};

// Renders the chart and writes a PNG (creating parent directories).
// Returns false on I/O failure.
bool save_png(const Chart& chart, const std::string& path, int width = 900, int height = 560);

// Standard palette (matplotlib tab10 order).
std::uint32_t palette(std::size_t i);

}  // namespace dsa
