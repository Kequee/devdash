#include <napi.h>
#include <string>
#include <iostream>
#include <windows.h>

Napi::Number TestListSubdirs(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument").ThrowAsJavaScriptException();
        return Napi::Number::New(env, -1);
    }

    std::string path = info[0].As<Napi::String>().Utf8Value();

#ifdef _WIN32
    WIN32_FIND_DATAA find_data;
    std::string search_path = path + "\\*";
    HANDLE hFind = FindFirstFileA(search_path.c_str(), &find_data);

    if (hFind == INVALID_HANDLE_VALUE) {
        DWORD err = GetLastError();
        std::cout << "FindFirstFileA failed, error: " << err << std::endl;
        return Napi::Number::New(env, -2);
    }

    int count = 0;
    do {
        if (find_data.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) {
            std::string name(find_data.cFileName);
            if (name != "." && name != "..") {
                count++;
                std::cout << "Found dir: " << name << std::endl;
            }
        }
    } while (FindNextFileA(hFind, &find_data));

    FindClose(hFind);
    std::cout << "Total: " << count << " directories" << std::endl;

    return Napi::Number::New(env, count);
#else
    return Napi::Number::New(env, 0);
#endif
}

Napi::Number TestReadFile(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();

    if (info.Length() < 1 || !info[0].IsString()) {
        Napi::TypeError::New(env, "Expected string argument").ThrowAsJavaScriptException();
        return Napi::Number::New(env, -1);
    }

    std::string path = info[0].As<Napi::String>().Utf8Value();

#ifdef _WIN32
    HANDLE file_handle = CreateFileA(
        path.c_str(),
        GENERIC_READ,
        FILE_SHARE_READ,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr
    );

    if (file_handle == INVALID_HANDLE_VALUE) {
        DWORD err = GetLastError();
        std::cout << "CreateFileA failed for " << path << ", error: " << err << std::endl;
        return Napi::Number::New(env, -1);
    }

    char buffer[4096];
    DWORD bytes_read = 0;
    BOOL ok = ReadFile(file_handle, buffer, sizeof(buffer) - 1, &bytes_read, nullptr);
    buffer[bytes_read] = '\0';

    CloseHandle(file_handle);

    if (!ok) {
        DWORD err = GetLastError();
        std::cout << "ReadFile failed, error: " << err << std::endl;
        return Napi::Number::New(env, -2);
    }

    std::cout << "ReadFile success, " << bytes_read << " bytes: " << buffer << std::endl;
    return Napi::Number::New(env, bytes_read);
#else
    return Napi::Number::New(env, 0);
#endif
}

Napi::Object InitTest(Napi::Env env, Napi::Object exports) {
    exports.Set(Napi::String::New(env, "testListSubdirs"),
        Napi::Function::New(env, TestListSubdirs));
    exports.Set(Napi::String::New(env, "testReadFile"),
        Napi::Function::New(env, TestReadFile));
    return exports;
}

NODE_API_MODULE(test_native, InitTest)
