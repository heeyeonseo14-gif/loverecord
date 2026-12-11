# SPACE CITY ATELIER V5

## 美术与渲染方向
- 采用高精细像素娃娃作为 SPACE 城市居民的统一角色基底。
- 服装不再由矩形色块拼成。上衣、外套使用独立透明像素服装素材层；下装使用有机曲线轮廓、布料纹理、褶皱、缝线和下摆细节。
- 发型、鞋子、配饰采用独立图层，并按后发、身体、服装、鞋履、前发、配饰的顺序合成。
- 预览卡片使用当前角色穿戴指定单品后的完整人物效果。

## 新增文件
- `space-city-avatar-art.js`：Atelier 人物分层渲染器。
- `assets/space-city/characters/base-doll-skin-0.png` 至 `base-doll-skin-5.png`：六种肤色基底。
- `assets/space-city/characters/garments/`：透明服装素材图层。
- `SPACE-CITY-ATELIER-V5.md`：本说明。

## 更新文件
- `index.html`：在 SPACE CITY 主模块之前加载 Atelier 渲染器，并更新脚本版本。
- `space-city-v1.js`：切换到新人物渲染器、完整人物试穿缩略图、配饰多件叠戴与旧存档迁移。
- `sw.js`：更新缓存版本，并预缓存新渲染器和人物素材。

## 存档兼容
- 原有发型、服装、外套、鞋子和睡衣 ID 保留。
- 原本单一的 `outfit.accessory` 会迁移到 `outfit.accessoryLayers`；旧字段保留为 `acc-none`，不清除旧角色资料。
- 服装预设和既有居民数据继续使用原有 ID。

## 当前范围说明
- 本版重点完成身体基底、服装图层、试穿预览、发型与配饰渲染。
- 脸型/眼型/眉形的全部可视化细分仍需后续独立脸部素材批次；现有相关存档字段保留。
- 角色以高精细 2D 像素素材呈现，不是 3D 模型。
- 需在实际 Android/iOS 设备部署后检查不同衣服组合、遮挡顺序与缩略图表现。
