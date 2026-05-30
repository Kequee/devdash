#ifndef DEVASH_ICON_EXTRACTOR_H
#define DEVASH_ICON_EXTRACTOR_H

#include <string>
#include <vector>
#include <optional>
#include <mutex>
#include <future>

#ifdef _WIN32
#include <windows.h>
#include <shellapi.h>
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "shlwapi.lib")
#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "oleaut32.lib")
#else
#include <dirent.h>
#include <sys/stat.h>
#endif

namespace devdash {

struct IconResult {
    bool success;
    std::string error_message;
    std::vector<unsigned char> png_data;
    double extract_time_ms;
};

class IconExtractor {
public:
    IconExtractor();
    ~IconExtractor();

    void set_num_threads(int num_threads);
    int get_num_threads() const;

    IconResult extract_icon(const std::string& file_path, int icon_index = 0);
    std::vector<IconResult> extract_icons_parallel(const std::vector<std::string>& file_paths);

    static bool is_ico_file(const std::string& file_path);
    static bool is_exe_file(const std::string& file_path);

private:
    bool extract_icon_ico(const std::string& file_path, std::vector<unsigned char>& output);
    bool extract_icon_exe(const std::string& file_path, int icon_index, std::vector<unsigned char>& output);
    bool convert_hicon_to_png(HICON hIcon, std::vector<unsigned char>& output);

    int num_threads_;
    std::mutex mutex_;
};

IconResult extract_icon(const std::string& file_path, int icon_index = 0);
std::vector<IconResult> extract_icons_parallel(const std::vector<std::string>& file_paths);

}

#endif