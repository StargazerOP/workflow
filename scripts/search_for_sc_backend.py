#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
语义搜索后端（开发阶段原型代码）。
注意：Flask 路由已整合到 app.py，此文件保留作为参考。
如需独立运行，请添加 if __name__ == '__main__': 入口块。
"""
import json
import pickle
from FlagEmbedding import BGEM3FlagModel

# ==========================================
# 1. 定义 LiteSearcher 类 (这个只初始化一次)
# ==========================================

class LiteSearcher:
    def __init__(self, data_path, name_vecs_path, desc_vecs_path, model_name='my_code/bge-m3'):
        print(">>> 正在初始化 Lite 搜索器...")

        # 1. 加载原始数据 (只为了最后根据 index 取 shortcut 内容)
        try:
            with open(data_path, 'r', encoding='utf-8') as f:
                self.raw_data = json.load(f)
                # 兼容处理：如果根节点是 dict 且有 shortcut_history_list key
                if isinstance(self.raw_data, dict) and 'shortcut_history_list' in self.raw_data:
                    self.shortcuts = self.raw_data['shortcut_history_list']
                else:
                    self.shortcuts = self.raw_data
            print(f"1. 原始数据加载完毕，共 {len(self.shortcuts)} 条")
        except Exception as e:
            print(f"Error loading data: {e}")
            self.shortcuts = []

        # 2. 加载预计算的向量 (PKL)
        # 假设 PKL 里存的是 numpy.ndarray 类型的 dense_vecs
        print("2. 正在加载向量缓存...")
        with open(name_vecs_path, 'rb') as f:
            self.name_vecs = pickle.load(f)
        with open(desc_vecs_path, 'rb') as f:
            self.desc_vecs = pickle.load(f)
        print(f"   向量加载完毕. Name shape: {self.name_vecs.shape}, Desc shape: {self.desc_vecs.shape}")

        # 3. 初始化 BGE-M3 模型 (仅用于编码 Query)
        # use_fp16=True 可以加快编码速度并减少显存占用
        print(f"3. 正在加载模型 {model_name}...")
        self.model = BGEM3FlagModel(model_name, use_fp16=True)
        print(">>> 初始化完成")

    def search(self, query, top_k=5, alpha=0.6):
        """
        alpha: 权重系数，越大越看重 name 的匹配度 (0.6 表示 name占60%, desc占40%)
        """
        # 1. 编码 Query
        # BGE-M3 encode 返回的是一个字典，我们需要 'dense_vecs'
        # max_length 根据你的需求调整，查询通常比较短
        query_emb = self.model.encode([query],
                                      batch_size=1,
                                      max_length=128)['dense_vecs']

        # query_emb shape 是 (1, 1024)

        # 2. 计算相似度 (矩阵乘法 / 点积)
        # 也就是 query_vec @ all_vecs.T
        # 结果 shape: (N,)
        score_name = self.name_vecs @ query_emb.T
        score_desc = self.desc_vecs @ query_emb.T

        # 展平为一维数组
        score_name = score_name.flatten()
        score_desc = score_desc.flatten()

        # 3. 加权融合分数
        final_scores = score_name * alpha + score_desc * (1 - alpha)

        # 4. 获取 Top K 的索引 (argsort 从小到大排，所以取负切片)
        top_indices = final_scores.argsort()[::-1][:top_k]

        # 5. 组装结果
        result_list = []

        print(f"\n>>> 搜索词: [{query}]")
        for rank, idx in enumerate(top_indices):
            item = self.shortcuts[idx]
            score = final_scores[idx]

            # 打印信息 (调试用)
            print(f"Rank {rank + 1}: {item.get('NameINStore', '无名称')} (Score: {score:.4f})")

            # 提取你需要保存的字段：shortcut_history_list[idx]["shortcut"]
            # 这里的 item 已经是 shortcut_history_list[idx] 了
            target_content = item.get("shortcut", "")

            # 构造返回的 JSON 结构
            result_json = {
                "index": int(idx),
                "score": float(score),
                "name": item.get('name'),
                "shortcut": target_content  # 这里就是你要的核心内容
            }
            result_list.append(result_json)

        return result_list



# ==========================================
# 2. 全局初始化 Searcher (单例模式)
# ==========================================

# 请务必修改为你实际的路径
DATA_PATH = '5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json'
NAME_VEC_PKL = 'name_vecs_2474.pkl'
DESC_VEC_PKL = '/desc_vecs_2474.pkl'
MODEL_NAME = 'bge-m3'  # 本地路径

# 全局变量，用于存储搜索器实例
global_searcher = None

def init_app_searcher():
    """
    初始化搜索器的辅助函数。
    在 Flask 启动前调用，或者在第一次请求时懒加载。
    这里我们选择在脚本加载时直接初始化。
    """
    global global_searcher
    if os.path.exists(DATA_PATH) and os.path.exists(NAME_VEC_PKL):
        global_searcher = LiteSearcher(DATA_PATH, NAME_VEC_PKL, DESC_VEC_PKL, MODEL_NAME)
    else:
        logging.warning("⚠️ 警告: 数据文件路径不存在，搜索功能将不可用。请检查路径配置。")

# 执行初始化 (这一步会在 Flask 启动时运行一次)
init_app_searcher()

def find_similar_template():
    """
    根据用户输入查找最相似的工作流模板 (基于语义搜索)。
    """
    try:
        data = request.json
        # 获取用户输入，如果为空则直接返回
        user_input = data.get('input', '').strip()

        if not user_input:
            return jsonify({"template": None, "score": 0})

        # 检查搜索器是否可用
        if global_searcher is None:
            logging.error("搜索器未初始化")
            return jsonify({"error": "Search engine not initialized"}), 500

        logging.info(f"🔍 [语义搜索] 用户输入: {user_input}")

        # --- 执行搜索 ---
        # top_k=1 因为我们只需要最匹配的那一个
        # alpha=0.6 侧重名称匹配，你可以根据实际效果调整
        results = global_searcher.search(user_input, top_k=1, alpha=0.6)

        best_match = None
        highest_score = 0
        match_data = None

        if results:
            top_result = results[0]
            highest_score = top_result['score']
            best_match = top_result['name']
            # 如果你需要返回具体的 shortcut 内容给前端，可以在这里获取
            # match_data = top_result['shortcut']

        # --- 设定阈值 ---
        # 语义搜索的分数通常在 0-1 之间 (如果向量未归一化可能会更高)
        # 建议阈值设为 0.4 ~ 0.6，低于此值可能是不相关的匹配
        SEMANTIC_THRESHOLD = 0.45

        if highest_score > SEMANTIC_THRESHOLD:
            logging.info(f'✅ [匹配成功] 模板: "{best_match}" (得分: {highest_score:.4f})')

            # 构造返回结果
            # 注意：这里 template 返回的是数据中的 name 字段
            # 如果前端需要的是 .json 文件名，你需要确保数据源里的 name 就是文件名，或者做一层映射
            result = {
                "template": best_match,
                "score": highest_score,
                # "data": match_data # 可选：如果前端需要直接拿到 shortcut 数据
            }
        else:
            logging.info(f'❌ [匹配失败] 最高得分 {highest_score:.4f} 低于阈值 {SEMANTIC_THRESHOLD}，将使用 AI 生成')
            result = {"template": None, "score": 0}

        return jsonify(result)

    except Exception as e:
        logging.error(f"查找相似模板时出错: {e}", exc_info=True)
        return jsonify({"error": str(e)}), 500

"""
输入是
{
    "input": "替换文本并保存" // 必选，用户输入的查询文本，空字符串会直接返回无匹配
}

输出是
{
    "template": "text_replace_save.json", // 匹配到的模板文件名
"score": 7 // 最终相似度得分
}

{
    "template": null,
    "score": 0
}
"""