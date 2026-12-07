/**
 * 合并导入：读取一份配置文件，把其中的分类和搜索引擎追加到现有列表中。
 * 只新增内容，不删除也不覆盖现有引擎，便于从其他站点/用户导入备份。
 */
import { readConfig } from './configSchema.js';
import { isPlainObject, normalizeEngineAction } from './configData.js';

/**
 * 引擎去重键：忽略首尾空白、协议/域名大小写与末尾斜杠，
 * 路径与查询参数保持原样（%s 等占位符因此原样参与比较）。
 */
export function engineUrlKey(url) {
  const value = typeof url === 'string' ? url.trim() : '';
  if (!value) return '';
  return value
    .replace(
      /^([a-z][a-z\d+.-]*:\/\/)?([^/?#]+)/i,
      (match, scheme = '', host) => scheme.toLowerCase() + host.toLowerCase(),
    )
    .replace(/\/+$/, '');
}

/**
 * 引擎在合并导入时的身份：动作引擎按动作类型去重，搜索类引擎按链接去重。
 */
export function engineKey(engine) {
  const action = normalizeEngineAction(engine?.action);
  return action ? `action:${action}` : engineUrlKey(engine?.url);
}

/** 分类名比较键：忽略首尾空白与大小写 */
export function categoryNameKey(name) {
  return typeof name === 'string' ? name.trim().toLowerCase() : '';
}

/** 生成未被占用的分类键名，供合并时新增分类使用 */
export function uniqueCategoryKey(baseKey, usedKeys) {
  let key = typeof baseKey === 'string' && baseKey ? baseKey : 'imported';
  if (!usedKeys.has(key)) return key;
  let index = 2;
  while (usedKeys.has(`${key}-${index}`)) index += 1;
  return `${key}-${index}`;
}

/**
 * 把导入配置合并进现有分类列表：只追加新分类与引擎，不修改或删除已有条目。
 * categories 为设置面板的草稿分类数组（name/key/enabled/engines），会被原地追加；
 * createId 用于给新增条目分配内部 id。无法识别导入内容时返回 null。
 * @returns {{engines: number, categories: number, skipped: number} | null}
 */
export function mergeIntoCategories(categories, imported, createId) {
  const incoming = readConfig(imported);
  if (!incoming) return null;

  const stats = { engines: 0, categories: 0, skipped: 0 };
  const usedKeys = new Set(categories.map((category) => category.key));

  for (const [name, key, enabled] of incoming.engineCategories) {
    const engines = incoming.engineList[key] || [];
    // 先按键名匹配，再按名称匹配，便于合并改名但语义相同的分类
    const target =
      categories.find((category) => category.key === key) ||
      categories.find((category) => categoryNameKey(category.name) === categoryNameKey(name));

    const seen = new Set(
      (target ? target.engines : []).map((engine) => engineKey(engine)).filter(Boolean),
    );
    const additions = [];
    for (const engine of engines) {
      const urlKey = engineKey(engine);
      // 没有链接/动作或已存在相同条目时跳过，避免重复
      if (!urlKey || seen.has(urlKey)) {
        stats.skipped += 1;
        continue;
      }
      seen.add(urlKey);
      additions.push({ ...engine, _id: createId() });
    }
    if (!additions.length) continue;

    if (target) {
      target.engines.push(...additions);
    } else {
      const newKey = uniqueCategoryKey(key, usedKeys);
      usedKeys.add(newKey);
      categories.push({
        _id: createId(),
        name,
        key: newKey,
        enabled: Boolean(enabled),
        engines: additions,
      });
      stats.categories += 1;
    }
    stats.engines += additions.length;
  }

  return stats;
}

/** 配置里所有引擎数组；兼容只有 engineList、没有分类的导入文件 */
function engineGroups(config) {
  if (!isPlainObject(config) || !isPlainObject(config.engineList)) return [];
  return Object.values(config.engineList).filter(Array.isArray);
}

/**
 * 把当前配置里已有的内嵌图标补回待应用的配置。
 *
 * 导出/预览文本会剔除 faviconData（体积大），从文件或文本框应用配置时，
 * 已有条目的缓存图标会随之丢失。应用前按引擎身份（动作/链接）匹配，
 * 只补导入项缺失的 faviconData；导入项自带图标时以导入项为准。
 * imported 会被原地修改。
 * @returns {number} 补回的图标数量
 */
export function restoreFaviconCache(imported, current) {
  const cache = new Map();
  for (const engines of engineGroups(current)) {
    for (const engine of engines) {
      if (!isPlainObject(engine) || !engine.faviconData) continue;
      const key = engineKey(engine);
      // 同一链接在本地重复出现时保留第一个缓存
      if (key && !cache.has(key)) cache.set(key, engine.faviconData);
    }
  }
  if (!cache.size) return 0;

  let restored = 0;
  for (const engines of engineGroups(imported)) {
    for (const engine of engines) {
      if (!isPlainObject(engine) || engine.faviconData) continue;
      const data = cache.get(engineKey(engine));
      if (!data) continue;
      engine.faviconData = data;
      restored += 1;
    }
  }
  return restored;
}
