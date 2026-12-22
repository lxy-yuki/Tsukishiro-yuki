// 搜索和清空错误记录共用同一套关键词匹配规则。
const lookup = ((entries) => {
  const normalize = value => value.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
  const aliases = {
    "0.a": ["小冬"], "0.b": ["特修斯悖论","Ship of Theseus"],
    "1.b": ["BEAST PRINCESS"], "3.b": ["Sasha Bear","Sasha"],
    "4.b": ["成开街97号"], "5.d": ["八大行星","太阳系","8 Planets","AU","天文单位","地球与木星","木星和地球"],
    "5.f": ["金雀"], "9.b": ["稍等速递","稍等快递"], "10": ["茂梨"]
  };
  const terms = entries.flatMap(entry =>
    [...entry.keys, ...(aliases[entry.code] || [])].map(key => ({ key: normalize(key), entry }))
  ).sort((a,b) => b.key.length-a.key.length);

  function lookup(value) {
    const query = normalize(value);
    const exact = terms.find(t => t.key === query);
    if (exact) return exact.entry;
    if (query.length < 2) return;
    const contained = terms.find(t => query.includes(t.key) && t.key !== "au");
    if (contained) return contained.entry;
    const partial = terms.filter(t => t.key.includes(query) && !/\d/.test(t.key));
    if (new Set(partial.map(t => t.entry)).size === 1) return partial[0].entry;
  }
  return lookup;
})(SEARCH_ENTRIES);
