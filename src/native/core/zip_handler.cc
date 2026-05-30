#include "../include/zip_handler.h"
#include <fstream>
#include <sstream>
#include <chrono>
#include <cstring>

#ifdef _WIN32
#include <shlwapi.h>
#include <shellapi.h>
#pragma comment(lib, "shlwapi.lib")
#else
#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#endif

namespace devdash {

ZipHandler::ZipHandler() {}

ZipHandler::~ZipHandler() {}

bool ZipHandler::create_directory_recursive(const std::string& dir_path) {
#ifdef _WIN32
    if (CreateDirectoryA(dir_path.c_str(), NULL) != 0) {
        return true;
    }
    DWORD error = GetLastError();
    if (error == ERROR_ALREADY_EXISTS && PathIsDirectoryA(dir_path.c_str())) {
        return true;
    }
    return false;
#else
    return mkdir(dir_path.c_str(), 0755) == 0 || errno == EEXIST;
#endif
}

ZipResult ZipHandler::extract(const std::string& zip_path, const std::string& dest_dir) {
    ZipResult result;
    result.success = false;
    result.entries_extracted = 0;

    auto start_time = std::chrono::high_resolution_clock::now();

    if (!is_valid_zip(zip_path)) {
        result.error_message = "Invalid or corrupted zip file";
        return result;
    }

    if (!create_directory_recursive(dest_dir)) {
        result.error_message = "Failed to create destination directory";
        return result;
    }

    result.success = extract_all(zip_path, dest_dir);

    auto end_time = std::chrono::high_resolution_clock::now();
    result.extract_time_ms = std::chrono::duration<double, std::milli>(end_time - start_time).count();

    return result;
}

bool zip_handler_is_valid_zip(const std::string& zip_path) {
    std::ifstream file(zip_path, std::ios::binary);
    if (!file) return false;

    char signature[4];
    file.read(signature, 4);
    return std::strncmp(signature, "PK\x03\x04", 4) == 0;
}

bool ZipHandler::extract_all(const std::string& zip_path, const std::string& dest_dir) {
    if (!is_valid_zip(zip_path)) {
        return false;
    }

    std::string cmd = "powershell -Command \"Expand-Archive -Path '" + zip_path + "' -DestinationPath '" + dest_dir + "' -Force\"";
    int ret = system(cmd.c_str());
    return ret == 0;
}

std::vector<std::string> ZipHandler::list_entries(const std::string& zip_path) {
    std::vector<std::string> entries;

    std::string cmd = "powershell -Command \"[System.IO.Compression.ZipFile]::OpenRead('" + zip_path + "').Entries | ForEach-Object { $_.FullName }\"";
#ifdef _WIN32
    FILE* pipe = _popen(cmd.c_str(), "r");
#else
    FILE* pipe = popen(cmd.c_str(), "r");
#endif
    if (pipe) {
        char buffer[512];
#ifdef _WIN32
        while (fgets(buffer, sizeof(buffer), pipe) != nullptr) {
#else
        while (fgets(buffer, sizeof(buffer), pipe) != nullptr) {
#endif
            std::string name(buffer);
            size_t pos = name.find('\n');
            if (pos != std::string::npos) {
                name = name.substr(0, pos);
            }
            if (!name.empty()) {
                entries.push_back(name);
            }
        }
#ifdef _WIN32
        _pclose(pipe);
#else
        pclose(pipe);
#endif
    }

    return entries;
}

bool ZipHandler::is_valid_zip(const std::string& zip_path) {
    return zip_handler_is_valid_zip(zip_path);
}

}