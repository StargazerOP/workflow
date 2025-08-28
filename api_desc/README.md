# API文档生成与分类工具

这个工具用于整合多个API相关文件，生成一个统一的API文档JSON文件，并进行智能分类，方便大模型工具使用和开发者参考。

## 功能特点

### 统一API文档生成 (generate_unified_api_doc.py)

- 整合多个API信息源文件
- 提取API描述、参数、返回值等关键信息
- 生成参数填充格式指南
- 收集参数示例值
- 生成API调用示例代码
- 输出为结构化的JSON文档

### API分类 (classify_apis.py)

- 按API命名前缀进行分类
- 按API功能进行分类
- 对is.workflow.actions进行二级细分
- 支持基于关键词的智能功能分类
- 生成分类统计信息
- 输出为层次化的JSON文档

### API搜索工具 (create_api_search_tool.py)

- 按API名称搜索
- 按API描述搜索
- 按功能类别筛选
- 按API前缀筛选
- 显示API详细信息（包括参数、返回值）
- 查看API统计信息
- 列出所有功能分类和前缀分类

## 使用方法

### 步骤1: 生成统一API文档

1. 确保所有数据源文件在同一目录下：
   - `all_api2info.json`
   - `all_api2paraname2paratype.json`
   - `all_api2parasummary.json`
   - `all_shortcuts_paras_that_is_necessary_in_query.json`

2. 运行Python脚本：
   ```bash
   python generate_unified_api_doc.py
   ```

3. 脚本将在同一目录下生成 `unified_api_documentation.json` 文件

### 步骤2: 对API进行分类

1. 确保已生成 `unified_api_documentation.json` 文件

2. 运行Python脚本：
   ```bash
   python classify_apis.py
   ```

3. 脚本将在同一目录下生成 `categorized_api_documentation.json` 文件

### 步骤3: 使用API搜索工具

1. 确保已生成 `categorized_api_documentation.json` 文件

2. 运行Python脚本进行各种搜索操作：

   ```bash
   # 显示帮助信息
   python create_api_search_tool.py --help
   
   # 显示API统计信息
   python create_api_search_tool.py --statistics
   
   # 列出所有功能分类
   python create_api_search_tool.py --list-functions
   
   # 列出所有前缀分类
   python create_api_search_tool.py --list-prefixes
   
   # 按名称搜索API
   python create_api_search_tool.py --name --query "file"
   
   # 按描述搜索API
   python create_api_search_tool.py --description --query "resize"
   
   # 按功能类别筛选API
   python create_api_search_tool.py --function "文件操作"
   
   # 按前缀筛选API
   python create_api_search_tool.py --prefix "is.workflow.actions"
   
   # 显示API详细参数信息
   python create_api_search_tool.py --name --query "file" --detailed
   
   # 限制结果数量
   python create_api_search_tool.py --name --query "get" --limit 5
   
   # 使用统一文档而非分类文档
   python create_api_search_tool.py --unified --name --query "file"
   ```

## 输出文件格式

### unified_api_documentation.json

统一API文档的结构如下：

```json
{
  "api_name": {
    "description": "API的自然语言描述",
    "parameters": {
      "param_name": {
        "type": "参数类型",
        "description": "参数的自然语言描述",
        "format": "填充格式说明",
        "default": "默认值(如果有)",
        "required": true/false,
        "example_values": ["示例1", "示例2", "示例3"]
      },
      // 其他参数...
    },
    "return_value": {
      "type": "返回值类型",
      "description": "返回值描述"
    },
    "user_friendly_summary": "用户友好的描述模板",
    "code_example": "示例代码"
  }
}
```

### categorized_api_documentation.json

分类API文档的结构如下：

```json
{
  "categories_by_prefix": {
    "is.workflow.actions": {
      "filter": {
        "is.workflow.actions.filter.photos": { /* API详情 */ },
        // 其他同类API...
      },
      // 其他子类别...
    },
    // 其他前缀分类...
  },
  "categories_by_function": {
    "文件操作": {
      "is.workflow.actions.file": { /* API详情 */ },
      // 其他同功能API...
    },
    // 其他功能分类...
  },
  "statistics": {
    "by_prefix": {
      "is.workflow.actions": {
        "total": 354,
        "subcategories": {
          "filter": 14,
          // 其他子类别统计...
        }
      },
      // 其他前缀统计...
    },
    "by_function": {
      "文件操作": 447,
      // 其他功能统计...
    },
    "total_apis": 1414
  }
}
```

## 分类方法说明

### 前缀分类

- 基于API名称的前缀进行分类，例如`is.workflow.actions`
- 对于`is.workflow.actions`前缀的API，进一步按第四部分进行二级分类，例如`filter`、`detect`等

### 功能分类

基于API名称和描述中的关键词，将API分为以下功能类别：

- 文件操作
- 媒体处理
- 通信服务
- 网络服务
- 系统功能
- 数据处理
- 用户交互
- 位置服务
- 日程管理
- 社交媒体
- 第三方服务
- 设备控制
- 开发工具
- 其他功能

- 位置服务 (21个API) 
- 其他功能 (172个API)
- 媒体处理 (145个API)
- 开发工具 (12个API) 
- 数据处理 (215个API)
- 文件操作 (447个API)
- 日程管理 (25个API) 
- 用户交互 (46个API) 
- 社交媒体 (8个API)  
- 第三方服务 (3个API)
- 系统功能 (69个API) 
- 网络服务 (166个API)
- 设备控制 (22个API) 
- 通信服务 (63个API) 

## 注意事项

- 所有数据文件必须使用UTF-8编码
- 脚本处理过程中会自动处理JSON格式，确保输出为有效的JSON
- 对于每个参数，最多收集3个示例值
- 如果在快捷指令参数中找不到示例值，会根据参数类型生成默认示例
- 功能分类基于关键词匹配，可能存在少量分类不准确的情况