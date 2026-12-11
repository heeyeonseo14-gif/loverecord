# SPACE CITY Character Creator V6

## 美术与交互规范
- 2D 高精度像素插画风；角色正面立绘为主。
- 人物身体按年龄与性别选择独立基底：儿童、青少年、青年、成年、老年 × 男/女。
- 捏脸数据影响角色实际预览：脸型、眼型、眉形、鼻型、唇形、瞳色、眼睛大小与眼距。
- 表情渲染沿用同一角色脸部特征，不再以 Emoji 替代人物五官。
- 服装、下装、鞋子和配饰均通过独立透明 PNG 图层显示；V6 不调用旧的 SVG 几何服装/鞋履/配饰绘制函数。
- 人物体型宽高微调与年龄/性别基底共同影响角色预览；衣服、鞋和配饰按体型缩放。

## V6 改动文件
### 替换
- `index.html`：更新角色渲染器与 SPACE CITY 脚本版本号。
- `space-city-v1.js`：加入捏脸/年龄/性别/身体宽高控制、表情应用同步、旧存档字段补齐。
- `space-city-avatar-art.js`：使用年龄/性别身体基底、像素五官层与透明 PNG 衣物素材；移除旧 SVG 几何衣服/鞋子/配饰渲染路径。
- `sw.js`：更新缓存版本并预缓存 V6 人物与服装素材。

### 新增
- `assets/space-city/characters/bodies/`：年龄/性别身体基底及肤色版本。
- `assets/space-city/characters/bottoms/`：独立下装/裙装 PNG。
- `assets/space-city/characters/shoes/`：独立鞋履 PNG。
- `assets/space-city/characters/accessories/`：独立帽子、眼镜、包包及其他配饰 PNG。
- `SPACE-CITY-CHARACTER-CREATOR-V6.md`：本说明。

## 角色阶段映射
- 儿童：1–12 岁
- 青少年：13–19 岁
- 青年：20–34 岁
- 成年：35–59 岁
- 老年：60 岁及以上

老年女性当前使用成熟女性身体基底并叠加老年面部细节，后续可再替换成更独立的老年女性体型素材。

## 部署
将本补丁中的文件按原目录结构合并到 GitHub 仓库，不需要删除任何旧存档或旧素材。V6 会优先使用新素材；旧 `base-doll-skin-*.png` 文件保留作为兼容/回退资源。
