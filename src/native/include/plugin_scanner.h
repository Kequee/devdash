#pragma once

#include <string>
#include <vector>
#include <optional>
#include <thread>
#include <mutex>
#include <future>

namespace devdash {

struct PluginInfo {
    std::string id;
    std::string name;
    std::string type;
    std::string path;
    std::string icon_path;
};

struct ScanResult {
    std::vector<PluginInfo> plugins;
    std::string root_path;
    size_t total_files;
    double scan_time_ms;
};

class PluginScanner {
public:
    PluginScanner();
    ~PluginScanner();

    ScanResult scan_directory(const std::string& root_path, int num_threads = 4);
    std::optional<PluginInfo> parse_manifest(const std::string& manifest_path);

    void set_num_threads(int num_threads);
    int get_num_threads() const;

private:
    void scan_directory_recursive(const std::string& path, std::vector<PluginInfo>& results);
    std::string compute_file_hash(const std::string& file_path);
    std::vector<std::string> list_subdirectories(const std::string& path);

    int num_threads_;
    std::mutex mutex_;
};

ScanResult scan_plugins(const std::string& root_path);

}