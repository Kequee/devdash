#ifndef DEVASH_ZIP_HANDLER_H
#define DEVASH_ZIP_HANDLER_H

#include <string>
#include <vector>
#include <optional>
#include <mutex>

#ifdef _WIN32
#include <windows.h>
#else
#include <dirent.h>
#include <sys/stat.h>
#endif

namespace devdash {

struct ZipEntry {
    std::string name;
    size_t size;
    bool is_directory;
};

struct ZipResult {
    bool success;
    std::string error_message;
    int entries_extracted;
    double extract_time_ms;
};

class ZipHandler {
public:
    ZipHandler();
    ~ZipHandler();

    ZipResult extract(const std::string& zip_path, const std::string& dest_dir);
    ZipResult extractWithProgress(const std::string& zip_path, const std::string& dest_dir);

    static std::vector<std::string> list_entries(const std::string& zip_path);
    static bool is_valid_zip(const std::string& zip_path);

private:
    bool extract_all(const std::string& zip_path, const std::string& dest_dir);
    bool create_directory_recursive(const std::string& dir_path);

    std::mutex mutex_;
};

}

#endif