/*自由配置型 照明シミュレーター
   PDF出力機能*/
// PDF出力用の入力データ
let pdfExportData = {
  songTitle: "",
  bandCount: "",
  instruments: "",
  microphoneCount: "",
  songDuration: "",
  notes: ""
};
// 曲の長さを手動で変更したか記録
let pdfDurationManuallyEdited = false;
// 歌詞・曲構成の入力内容を保持
let pdfLyricsData = {};
// 歌詞・曲構成を管理するための時間キー
function getPdfLyricsTimeKey(time) {
  return Number(time).toFixed(1);
}
/*基本情報の自動取得*/
function getIndexPdfAutoData() {
  return {
    roomWidth:
      typeof roomWidth !== "undefined"
        ? roomWidth : "",
    roomDepth:
      typeof roomDepth !== "undefined"
        ? roomDepth : "",
    roomHeight:
      typeof roomHeight !== "undefined"
        ? roomHeight : "",
    songDuration:
      typeof timelineDuration !== "undefined"
        ? timelineDuration : ""
  };
}

// 自動取得した情報を確認画面に反映
function applyIndexPdfAutoData() {
  const autoData = getIndexPdfAutoData();
  // 曲の長さ
  if (!pdfDurationManuallyEdited) {
    pdfExportData.songDuration =
      autoData.songDuration;
    document.getElementById("pdfSongDuration").value =
      autoData.songDuration;
  }
  // 部屋のサイズ
  document.getElementById("pdfRoomWidth").textContent =
    autoData.roomWidth + " m";
  document.getElementById("pdfRoomDepth").textContent =
    autoData.roomDepth + " m";
  document.getElementById("pdfRoomHeight").textContent =
    autoData.roomHeight + " m";
}

/*タイムライン情報の自動取得*/
// 色コードを色名に変換
function getPdfColorName(hex) {
  if (!hex) return "未設定";
  const color = hex.toLowerCase();
  const colorNames = {
    "#ffffff": "白",
    "#ff0000": "赤",
    "#00ff00": "緑",
    "#0000ff": "青",
    "#ffff00": "黄",
    "#ff00ff": "紫・ピンク",
    "#00ffff": "水色",
    "#ffa500": "オレンジ",
    "#000000": "黒"
  };
  return colorNames[color] || color.toUpperCase();
}

// 時間の表示形式
function formatPdfSeconds(value) {
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toFixed(1)
    : "—";
}

// ラジアンを度数に変換
function formatPdfAngle(value) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return null;
  }
  const degree = number * 180 / Math.PI;
  return Math.round(degree) + "°";
}

// タイムラインの●から情報を取得
function getIndexPdfTimelineData() {
  const keyframes = Array.from(
    document.querySelectorAll("#keyframeInner .keyframe")
  );
  const timelineData = keyframes.map((keyframe, index) => {
    const data = keyframe.dataset;
    const time = Number(data.time);
    const isOn = data.isOn === "true";
    const isBlink = data.blink === "true";
    // 対象のライトを探す
    const targetObject =
      typeof objects !== "undefined"
        ? objects.find(obj =>
            obj.userData.name === data.target
          )
        : null;
    const lightType =targetObject?.userData.type || "";
    // 演出内容
    const effects = [];
    effects.push(isOn ? "ON" : "OFF");
    // 点滅演出
    if (isBlink) {
      const duration = Number(data.blinkDuration || 3);
      const speed = Number(data.blinkSpeed || 0.5);
      effects.push(
        "点滅（" +duration + "秒間、切替間隔" +speed + "秒）"
      );
    }
    // ライトの向きを取得
    const rotation = formatPdfAngle(data.rotation);
    const tilt = formatPdfAngle(data.tilt);
    // ムービングライト
    if (lightType === "ムービングライト") {
      const angles = [];
      if (rotation !== null) {
        angles.push("横" + rotation);
      }
      if (tilt !== null) {
        angles.push("縦" + tilt);
      }
      if (angles.length > 0) {
        effects.push(angles.join("／"));
      }
    }
    // テープライト
    else if (lightType === "テープライト") {
      if (rotation !== null) {
        effects.push("向き" + rotation);
      }
    }
    // 取得した情報をまとめる
    return {
      time: time,
      // 歌詞・曲構成
      lyrics:
        pdfLyricsData[getPdfLyricsTimeKey(time)] || "",
      target: data.target || "ライト名未設定",
      lightType: lightType,effect: effects.join("・"),
      isOn: isOn,isBlink: isBlink,
      color: data.color || "#ffffff",
      colorName: getPdfColorName(data.color),
      originalIndex: index
    };
  });
  // 時間順に並べ替える
  return timelineData
    .filter(item =>
      Number.isFinite(item.time) &&
      item.time >= 0
    )
    .sort((a, b) =>
      a.time - b.time ||
      a.originalIndex - b.originalIndex
    );
}
// タイムライン情報を確認画面に表示
function updatePdfTimelinePreview() {
  const container = document.getElementById(
    "pdfTimelinePreview"
  );
  if (!container) return;
  // 現在のタイムライン情報を取得
  const timelineData = getIndexPdfTimelineData();
  // 前回の表示を削除
  container.replaceChildren();
  // ●が登録されていない場合
  if (timelineData.length === 0) {
    const message = document.createElement("p");
    message.textContent ="タイムラインに●がありません。";
    message.style.color = "#777";
    container.appendChild(message);
    return;
  }
  // 演出の件数を表示
  const countText = document.createElement("p");
  countText.textContent =
    "取得した演出：" + timelineData.length + "件";
  countText.style.fontSize = "13px";
  container.appendChild(countText);
  // 表を作成
  const table = document.createElement("table");
  table.className = "pdfTimelineTable";
  // 表の見出し
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  ["時間","歌詞・曲構成","ライト","演出内容","色"].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);
  // 表の中身
  const tbody = document.createElement("tbody");
  timelineData.forEach(item => {
    const tr = document.createElement("tr");
    // 時間
    const timeCell = document.createElement("td");
    timeCell.textContent =formatPdfSeconds(item.time) + "秒";
    tr.appendChild(timeCell);
    // 歌詞・曲構成
    const lyricsCell = document.createElement("td");
    // 入力欄を作成
    const lyricsInput = document.createElement("textarea");
    lyricsInput.className = "pdfLyricsInput";
    lyricsInput.placeholder = "歌詞・イントロなど";
    lyricsInput.rows = 2;
    // 時間を取得
    const timeKey = getPdfLyricsTimeKey(item.time);
    lyricsInput.dataset.time = timeKey;
    // 前回入力した内容を復元
    lyricsInput.value =pdfLyricsData[timeKey] || "";
    // 入力内容が変更されたとき
    lyricsInput.addEventListener("input", function() {
      // 入力内容を保存
      pdfLyricsData[timeKey] = lyricsInput.value;
      // 同じ時間の入力欄にも反映
      document.querySelectorAll(
        "#pdfTimelinePreview .pdfLyricsInput"
      ).forEach(input => {
        if (
          input.dataset.time === timeKey &&
          input !== lyricsInput
        ) {
          input.value = lyricsInput.value;
        }
      });
    });
    // 入力欄を表に追加
    lyricsCell.appendChild(lyricsInput);
    tr.appendChild(lyricsCell);
    // ライト名
    const targetCell = document.createElement("td");
    targetCell.textContent = item.target;
    tr.appendChild(targetCell);
    // 演出内容
    const effectCell = document.createElement("td");
    effectCell.textContent = item.effect;
    tr.appendChild(effectCell);
    // 色
    const colorCell = document.createElement("td");
    if (item.isOn || item.isBlink) {
      const colorBox = document.createElement("span");
      colorBox.className = "pdfColorBox";
      if (/^#[0-9a-fA-F]{6}$/.test(item.color)) {
        colorBox.style.backgroundColor = item.color;
      }
      const colorText = document.createElement("span");
      colorText.textContent = item.colorName;
      colorCell.appendChild(colorBox);
      colorCell.appendChild(colorText);
    } else {colorCell.textContent = "—";}
    tr.appendChild(colorCell);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

/*照明器具の配置情報を取得*/
function getIndexPdfLightData() {
  if (typeof objects === "undefined") {
    return [];
  }
  const scale =typeof ROOM_SCALE !== "undefined"? ROOM_SCALE : 1;
  // ライトの種類ごとの番号
  const counts = {ML: 0,TL: 0,SL: 0,L: 0};
  return objects.map(obj => {
    const type = obj.userData.type;
    let prefix = "L";
    // ライトの種類を判定
    if (type === "ムービングライト") {
      prefix = "ML";
    } else if (type === "テープライト") {
      prefix = "TL";
    } else if (type === "スマートライト") {
      prefix = "SL";
    }
    counts[prefix]++;
    // 3D空間上の位置を取得
    const position = new THREE.Vector3();
    obj.getWorldPosition(position);
    // 設置場所
    const mountType =obj.userData.mountType || "floor";
    // 配置図に必要な情報をまとめる
    return {
      name: obj.userData.name || "ライト",
      type: type,
      label: prefix + counts[prefix],
      prefix: prefix,
      x: position.x / scale,
      y: position.y / scale,
      z: position.z / scale,
      rotation: obj.rotation.y,
      mountType: mountType
    };
  });
}

/*照明器具の設置情報を取得*/
// 設置場所を日本語に変換
function getIndexPdfMountName(mountType) {
  const mountNames = {
    floor: "床",ceiling: "天井",wall: "壁",
    leftWall: "左壁",rightWall: "右壁",frontWall: "手前壁",
    backWall: "奥壁",wallLeft: "左壁",
    wallRight: "右壁",wallFront: "手前壁",wallBack: "奥壁"
  };
  return mountNames[mountType] || mountType || "未設定";
}

// 距離の表示形式
function formatIndexPdfDistance(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return "—";
  }
  // -0.00m などの表示を防ぐ
  const distance =Math.abs(number) < 0.005 ? 0 : number;
  return distance.toFixed(2) + " m";
}
// 照明器具の設置情報を取得
function getIndexPdfInstallationData() {
  const lights = getIndexPdfLightData();
  const width = Number(roomWidth);
  const depth = Number(roomDepth);
  return lights.map(light => {
    return {
      label: light.label,
      name: light.name,
      mountName:
        getIndexPdfMountName(light.mountType),
      // 左壁からの距離
      distanceFromLeft:
        light.x + width / 2,
      // 奥壁からの距離
      distanceFromBack:
      light.z + depth / 2,height: light.y
    };
  });
}

/* 設置情報一覧を確認画面に表示*/
function updatePdfInstallationPreview() {
  const container = document.getElementById("pdfInstallationPreview");
  if (!container) return;
  // 現在の設置情報を取得
  const lights = getIndexPdfInstallationData();
  // 前回の表示を削除
  container.replaceChildren();
  // ライトがない場合
  if (lights.length === 0) {
    const message = document.createElement("p");
    message.textContent ="照明器具が配置されていません。";
    container.appendChild(message);
    return;

  }
  // 照明器具の台数
  const countText = document.createElement("p");
  countText.textContent ="照明器具：" + lights.length + "台";
  countText.style.fontSize = "13px";
  container.appendChild(countText);
  // 表を作成
  const table = document.createElement("table");
  table.className = "pdfInstallationTable";
  // 表の見出し
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  ["略称","ライト名","設置場所","左壁から","奥壁から","高さ"
  ].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);
  // 表の中身
  const tbody = document.createElement("tbody");
  lights.forEach(light => {
    const tr = document.createElement("tr");
    const values = [
      light.label,light.name,light.mountName,
      formatIndexPdfDistance(light.distanceFromLeft),
      formatIndexPdfDistance(light.distanceFromBack),
      formatIndexPdfDistance(light.height)
    ];
    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
  // 補足説明
  const hint = document.createElement("div");
  hint.className = "pdfHint";
  hint.textContent ="※距離は照明器具のモデルの基準位置を示しています。";
  container.appendChild(hint);
}

/*家具・人物の配置情報を取得*/
function getIndexPdfFurnitureData() {

  if (typeof furnitureObjects === "undefined") {
    return [];
  }

  const scale = ROOM_SCALE;

  // 種類ごとの略称
  const prefixes = {
    grandPiano: "P",
    chair: "C",
    person: "H"
  };

  // 種類ごとの個数
  const counts = {
    P: 0,
    C: 0,
    H: 0
  };

  return furnitureObjects

    // 今回配置図に反映するもの
    .filter(obj =>
      ["grandPiano", "chair", "person"]
        .includes(obj.userData.type)
    )

    .map(obj => {

      const type = obj.userData.type;
      const prefix = prefixes[type];

      counts[prefix]++;

      // 3D空間上の位置を取得
      const position = new THREE.Vector3();

      obj.getWorldPosition(position);

      // オブジェクトの拡大・縮小情報
      const worldScale = new THREE.Vector3();

      obj.getWorldScale(worldScale);

      return {

        type: type,

        name: obj.userData.name,

        label: prefix + counts[prefix],

        // 位置をメートルに変換
        x: position.x / scale,
        z: position.z / scale,

        // 向き
        rotation: obj.rotation.y,

        // 横幅
        width:
          obj.userData.halfWidth * 2 *
          Math.abs(worldScale.x) / scale,

        // 奥行き
        depth:
          obj.userData.halfDepth * 2 *
          Math.abs(worldScale.z) / scale

      };

    });

}

/*配置図の座標変換*/
function getIndexPdfDiagramLayout() {
  const width = Number(roomWidth) || 8;
  const depth = Number(roomDepth) || 8;
  // 配置図全体のサイズ
  const svgWidth = 600;
  const svgHeight = 460;
  // 周囲の余白
  const padding = 65;
  // 部屋の縦横比を維持する倍率
  const diagramScale = Math.min(
    (svgWidth - padding * 2) / width,
    (svgHeight - padding * 2) / depth
  );
  const drawWidth = width * diagramScale;
  const drawDepth = depth * diagramScale;
  return {
    svgWidth: svgWidth,svgHeight: svgHeight,
    width: width,depth: depth,
    scale: diagramScale,left: (svgWidth - drawWidth) / 2,
    top: (svgHeight - drawDepth) / 2,
    drawWidth: drawWidth,drawDepth: drawDepth
  };
}

// 3D空間の座標を配置図の座標に変換
function getIndexPdfDiagramPoint(x, z, layout) {
  return {
    x:layout.left +(x + layout.width / 2) * layout.scale,
    y:layout.top +(z + layout.depth / 2) * layout.scale
  };
}

/* =========================================
   照明器具の配置図を作成
   ========================================= */

// SVG内の文字を安全に表示する
function escapeIndexPdfSvgText(value) {

  return String(value ?? "")

    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

}

/*家具・人物のSVGを作成*/
function createIndexPdfFurnitureSvg(item, layout) {

  // 配置図上の位置
  const p = getIndexPdfDiagramPoint(
    item.x,
    item.z,
    layout
  );

  // 配置図上での横幅・奥行き
  const w = item.width * layout.scale;
  const d = item.depth * layout.scale;

  // 3D空間の回転をSVGの回転に変換
  const angle =
    -item.rotation * 180 / Math.PI;

  const parts = [];

  // オブジェクトの位置
  parts.push(`
    <g transform="translate(${p.x},${p.y})">
      <g transform="rotate(${angle})">
  `);


  // =========================
  // グランドピアノ
  // =========================
  if (item.type === "grandPiano") {

    // ピアノ本体
    parts.push(`

      <path
        d="
          M ${-w * 0.5} ${d * 0.36}
          L ${w * 0.5} ${d * 0.36}
          L ${w * 0.5} ${d * 0.17}

          C ${w * 0.5} ${-d * 0.03},
            ${w * 0.17} ${-d * 0.06},
            ${w * 0.17} ${-d * 0.25}

          C ${w * 0.17} ${-d * 0.44},
            ${-w * 0.03} ${-d * 0.5},
            ${-w * 0.2} ${-d * 0.5}

          C ${-w * 0.4} ${-d * 0.5},
            ${-w * 0.5} ${-d * 0.36},
            ${-w * 0.5} ${-d * 0.19}

          Z
        "
        fill="#181818"
        stroke="#dddddd"
        stroke-width="1.5"/>

      <!-- 鍵盤 -->
      <rect
        x="${-w / 2}"
        y="${d * 0.36}"
        width="${w}"
        height="${d * 0.14}"
        fill="#ffffff"
        stroke="#aaaaaa"
        stroke-width="0.8"/>

    `);

    // 鍵盤の区切り線
    for (let i = 1; i < 16; i++) {

      const keyX =
        -w / 2 + w * i / 16;

      parts.push(`
        <line
          x1="${keyX}"
          y1="${d * 0.36}"
          x2="${keyX}"
          y2="${d * 0.5}"
          stroke="#777777"
          stroke-width="0.6"/>
      `);

    }

  }


  // =========================
  // 椅子
  // =========================
  else if (item.type === "chair") {

    parts.push(`

      <!-- 座面 -->
      <rect
        x="${-w / 2}"
        y="${-d / 2}"
        width="${w}"
        height="${d}"
        rx="2"
        fill="#c4a484"
        stroke="#f1d9bf"
        stroke-width="1"/>

      <!-- 背もたれ -->
      <rect
        x="${-w / 2}"
        y="${-d / 2}"
        width="${w}"
        height="${d * 0.22}"
        rx="1"
        fill="#795c46"
        stroke="#f1d9bf"
        stroke-width="0.8"/>

    `);

  }


  // =========================
  // 人物
  // =========================
  else if (item.type === "person") {

    const headRadius =
      Math.min(w, d) * 0.28;

    parts.push(`

      <!-- 肩・胴体 -->
      <ellipse
        cx="0"
        cy="0"
        rx="${w / 2}"
        ry="${d * 0.38}"
        fill="#a6c9f5"
        stroke="#e1edff"
        stroke-width="1"/>

      <!-- 頭 -->
      <circle
        cx="0"
        cy="0"
        r="${headRadius}"
        fill="#f1d5b9"
        stroke="#ffffff"
        stroke-width="0.8"/>

      <!-- 人物の正面方向 -->
      <path
        d="
          M ${-w * 0.13} ${d * 0.4}
          L 0 ${d * 0.7}
          L ${w * 0.13} ${d * 0.4}
          Z
        "
        fill="#ffffff"/>

    `);

  }


  // 回転するグループを終了
  parts.push(`</g>`);


  // =========================
  // オブジェクトの略称
  // =========================

  const labelY =
    Math.hypot(
      w / 2 * Math.sin(angle * Math.PI / 180),
      d / 2 * Math.cos(angle * Math.PI / 180)
    );

  // 人物の名前は上側に表示
  const textY =
    item.type === "person"
      ? -labelY - 6
      : labelY + 13;

  parts.push(`

    <text
      x="0"
      y="${textY}"
      text-anchor="middle"
      font-size="10"
      font-weight="bold"
      fill="#ffffff"
      stroke="#354358"
      stroke-width="2"
      paint-order="stroke">

      ${escapeIndexPdfSvgText(item.label)}

    </text>

  `);

  parts.push(`</g>`);

  return parts.join("");

}


function createIndexPdfStageDiagram() {

  const layout = getIndexPdfDiagramLayout();

  const lights = getIndexPdfLightData();
  const furniture = getIndexPdfFurnitureData();

  const parts = [];


  // SVGの開始
  parts.push(`
    <svg xmlns="http://www.w3.org/2000/svg"
         viewBox="0 0 ${layout.svgWidth}
                      ${layout.svgHeight}"
         width="100%">

      <rect
        width="${layout.svgWidth}"
        height="${layout.svgHeight}"
        fill="#ffffff"/>
  `);


  // 部屋の外枠
  parts.push(`
    <rect
      x="${layout.left}"
      y="${layout.top}"
      width="${layout.drawWidth}"
      height="${layout.drawDepth}"
      fill="#354358"
      stroke="#9eb4ce"
      stroke-width="2"/>
  `);


  // 奥側・手前側の表示
  parts.push(`

    <text
      x="${layout.svgWidth / 2}"
      y="${layout.top - 15}"
      text-anchor="middle"
      font-size="15"
      fill="#333333">
      奥側（−Z）
    </text>

    <text
      x="${layout.svgWidth / 2}"
      y="${layout.top + layout.drawDepth + 25}"
      text-anchor="middle"
      font-size="15"
      fill="#333333">
      手前側（＋Z）
    </text>

  `);


  // 左右の表示
  const centerY =
    layout.top + layout.drawDepth / 2;

  const leftX = layout.left - 15;

  const rightX =
    layout.left + layout.drawWidth + 15;


  parts.push(`

    <text
      x="${leftX}"
      y="${centerY}"
      transform="rotate(-90 ${leftX} ${centerY})"
      text-anchor="middle"
      font-size="13"
      fill="#333333">
      左側（−X）
    </text>

    <text
      x="${rightX}"
      y="${centerY}"
      transform="rotate(90 ${rightX} ${centerY})"
      text-anchor="middle"
      font-size="13"
      fill="#333333">
      右側（＋X）
    </text>

  `);


  // 部屋の中央線
  parts.push(`

    <line
      x1="${layout.svgWidth / 2}"
      y1="${layout.top}"
      x2="${layout.svgWidth / 2}"
      y2="${layout.top + layout.drawDepth}"
      stroke="#78879a"
      stroke-dasharray="5 5"/>

    <line
      x1="${layout.left}"
      y1="${centerY}"
      x2="${layout.left + layout.drawWidth}"
      y2="${centerY}"
      stroke="#78879a"
      stroke-dasharray="5 5"/>

  `);

  // 家具・人物を1つずつ描画
  furniture.forEach(item => {

    parts.push(
      createIndexPdfFurnitureSvg(item, layout)
    );

  });


  // 照明器具を1つずつ描画
  lights.forEach(light => {

    const p = getIndexPdfDiagramPoint(
      light.x,
      light.z,
      layout
    );


    parts.push(`
      <g transform="translate(${p.x},${p.y})">
    `);


    // ムービングライト
    if (light.prefix === "ML") {

      parts.push(`

        <rect
          x="-14" y="-14"
          width="28" height="28"
          rx="4"
          fill="#dce9f8"
          stroke="#9eb4ce"
          stroke-width="2"/>

        <circle
          cx="0" cy="0" r="8"
          fill="#61758e"/>

      `);

    }


    // テープライト
    else if (light.prefix === "TL") {

      const angle =
        -light.rotation * 180 / Math.PI;

      parts.push(`

        <g transform="rotate(${angle})">

          <rect
            x="-30" y="-5"
            width="60" height="10"
            rx="3"
            fill="#c5e6d6"
            stroke="#8cb8a4"
            stroke-width="2"/>

        </g>

      `);

    }


    // スマートライト
    else if (light.prefix === "SL") {

      parts.push(`

        <circle
          cx="0" cy="0" r="11"
          fill="#ffe5a0"
          stroke="#ffffff"
          stroke-width="2"/>
      `);

    }
    // その他のライト
    else {
      parts.push(`
        <circle
          cx="0" cy="0" r="10"
          fill="#dddddd"/>
      `);
    }

    // 天井に設置されたライト
    if (light.mountType === "ceiling") {
      parts.push(`
        <circle
          cx="0" cy="0" r="20"
          fill="none"
          stroke="#ffffff"
          stroke-width="1.5"
          stroke-dasharray="4 3"/>
      `);
    }
    // ライトの略称
    parts.push(`
      <text
        x="0"
        y="34"
        text-anchor="middle"
        font-size="15"
        font-weight="bold"
        fill="#ffffff"
        stroke="#354358"
        stroke-width="3"
        paint-order="stroke">
        ${escapeIndexPdfSvgText(light.label)}
      </text>
    `);
    parts.push(`</g>`);
  });
  // SVGの終了
  parts.push(`</svg>`);
  return parts.join("");
}

/* =========================================
   配置図を確認画面に表示
   ========================================= */

function updatePdfStageDiagramPreview() {

  const container = document.getElementById(
    "pdfStageDiagramPreview"
  );

  if (!container) return;


  // 配置図を表示
  container.innerHTML =
    createIndexPdfStageDiagram();


  // 凡例を追加
  const legend = document.createElement("div");

  legend.className = "pdfDiagramLegend";

  legend.textContent =
    "ML：ムービングライト ／ " +
    "TL：テープライト ／ " +
    "SL：スマートライト";

  container.appendChild(legend);

  // 家具・人物の凡例
  const furnitureLegend =
    document.createElement("div");

  furnitureLegend.className =
    "pdfDiagramLegend";

  furnitureLegend.textContent =
    "P：ピアノ ／ " +
    "C：椅子 ／ " +
    "H：人物（矢印は正面方向）";

  container.appendChild(furnitureLegend);


  // 天井設置の説明
  const mountLegend = document.createElement("div");

  mountLegend.className = "pdfDiagramLegend";

  mountLegend.textContent =
    "破線の丸：天井に設置されたライト";

  container.appendChild(mountLegend);


  // 略称と実際のライト名の対応
  const lights = getIndexPdfLightData();

  lights.forEach(light => {

    const item = document.createElement("div");

    item.className = "pdfDiagramLightName";

    item.textContent =
      light.label + "：" + light.name;

    container.appendChild(item);

  });


  // ライトがない場合
  if (lights.length === 0) {

    const message = document.createElement("p");

    message.textContent =
      "照明器具が配置されていません。";

    container.appendChild(message);

  }

}

/*PDF出力確認画面の作成*/
function initializePdfExportDialog() {
  // 二重作成を防止
  if (document.getElementById("pdfExportOverlay")) {
    return;
  }
  // 確認画面のCSS
  const style = document.createElement("style");

  style.textContent = `

    #pdfExportOverlay {
      display: none;
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(0, 0, 0, 0.65);
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
    }

    #pdfExportDialog {
      width: 100%;
      max-width: 760px;
      max-height: 90vh;
      overflow-y: auto;
      background: #ffffff;
      color: #222222;
      border-radius: 12px;
      padding: 24px;
      box-sizing: border-box;
      box-shadow: 0 8px 30px rgba(0,0,0,0.3);
    }

    #pdfExportDialog h3 {
      margin: 0 0 10px;
      font-size: 20px;
    }

    #pdfExportDialog h4 {
      margin: 15px 0 8px;
      font-size: 15px;
    }

    #pdfExportDialog .pdfDescription {
      font-size: 13px;
      color: #666666;
      margin-bottom: 20px;
    }

    #pdfExportDialog .pdfField {
      margin-bottom: 14px;
    }

    #pdfExportDialog .pdfField label {
      display: block;
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 5px;
    }

    #pdfExportDialog input,
    #pdfExportDialog textarea {
      display: block;
      width: 100%;
      padding: 9px;
      border: 1px solid #cccccc;
      border-radius: 5px;
      box-sizing: border-box;
      font: inherit;
      font-size: 14px;
      background: white;
      color: #222222;
    }

    #pdfExportDialog textarea {
      resize: vertical;
      min-height: 65px;
    }

    #pdfExportDialog .pdfHint {
      color: #777777;
      font-size: 12px;
      margin-top: 4px;
    }

    /* 部屋サイズの表示 */

    #pdfExportDialog .pdfRoomInfo {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    #pdfExportDialog .pdfRoomItem {
      background: #f1f3f5;
      border: 1px solid #dddddd;
      border-radius: 6px;
      padding: 12px 5px;
      text-align: center;
    }

    #pdfExportDialog .pdfRoomLabel {
      font-size: 12px;
      color: #666666;
      margin-bottom: 5px;
    }

    #pdfExportDialog .pdfRoomValue {
      font-size: 18px;
      font-weight: bold;
    }

    /* 配置図の表示領域 */
    #pdfStageDiagramPreview {
      padding: 8px;
      background: #ffffff;
      border: 1px solid #cccccc;
      border-radius: 6px;
      color: #333333;
      font-size: 13px;
      text-align: center;
    }
    /* 配置図のSVG */
    #pdfStageDiagramPreview svg {
      display: block;
      width: 100%;
      height: auto;
    }
    /* 配置図の凡例 */

    #pdfStageDiagramPreview .pdfDiagramLegend {
      margin-top: 6px;
      font-size: 11px;
      color: #666666;
    }
    /* ライトの略称と名前 */
    #pdfStageDiagramPreview .pdfDiagramLightName {
      margin-top: 5px;
      font-size: 12px;
      text-align: left;
      padding-left: 10px;
    }
    /* 照明器具の設置情報一覧 */
    #pdfInstallationPreview {
      max-height: 260px;
      overflow: auto;
      padding: 8px;
      border: 1px solid #cccccc;
      border-radius: 6px;
      background: #ffffff;
      color: #222222;
      text-align: left;
      font-size: 13px;
    }
    /* 設置情報の表 */
    #pdfExportDialog .pdfInstallationTable {
      width: 100%;
      min-width: 550px;
      border-collapse: collapse;
      font-size: 12px;
    }
    #pdfExportDialog .pdfInstallationTable th,
    #pdfExportDialog .pdfInstallationTable td {
      border: 1px solid #dddddd;
      padding: 8px;
      text-align: left;
      vertical-align: middle;
      overflow-wrap: anywhere;
    }
    #pdfExportDialog .pdfInstallationTable th {
      background: #eeeeee;
      position: sticky;
      top: 0;
      z-index: 1;
    }
    /* 略称を中央に表示 */
    #pdfExportDialog .pdfInstallationTable td:first-child {
      text-align: center;
      font-weight: bold;
      white-space: nowrap;
    }
    /* 距離の数値を右揃えにする */
    #pdfExportDialog .pdfInstallationTable td:nth-child(n+4) {
      text-align: right;
      white-space: nowrap;
    }
    /* タイムライン一覧の表示領域 */
    #pdfTimelinePreview {
      max-height: 260px;
      overflow: auto;
      padding: 8px;
      border: 1px solid #cccccc;
      border-radius: 6px;
      background: #ffffff;
      color: #222222;
      text-align: left;
    }
    /* タイムライン一覧の表 */
    #pdfExportDialog .pdfTimelineTable {
      width: 100%;
      min-width: 620px;
      border-collapse: collapse;
      font-size: 12px;
    }
    #pdfExportDialog .pdfTimelineTable th,
    #pdfExportDialog .pdfTimelineTable td {
      border: 1px solid #dddddd;
      padding: 8px;
      text-align: left;
      vertical-align: top;
      overflow-wrap: anywhere;
    }
    #pdfExportDialog .pdfTimelineTable th {
      background: #eeeeee;
      position: sticky;
      top: 0;
      z-index: 1;
    }
    #pdfExportDialog .pdfTimelineTable td:first-child {
      white-space: nowrap;
    }

    /* 歌詞・曲構成の列 */
    #pdfExportDialog .pdfTimelineTable th:nth-child(2),
    #pdfExportDialog .pdfTimelineTable td:nth-child(2) {
      width: 30%;
      min-width: 150px;
    }
    /* 歌詞・曲構成の入力欄 */
    #pdfExportDialog .pdfTimelineTable .pdfLyricsInput {
      display: block;
      width: 100%;
      min-height: 45px;
      padding: 6px;
      border: 1px solid #cccccc;
      border-radius: 4px;
      box-sizing: border-box;
      font-size: 12px;
      line-height: 1.5;
      font-family: inherit;
      resize: vertical;
      background: #ffffff;
      color: #222222;
    }
    /* 入力欄を選択したとき */
    #pdfExportDialog .pdfTimelineTable .pdfLyricsInput:focus {
      outline: none;
      border-color: #2676d9;
      background: #f5f9ff;
    }
    /* 入力例の文字 */
    #pdfExportDialog .pdfLyricsInput::placeholder {
      color: #999999;
      font-size: 11px;
    }
    /* 色見本 */
    #pdfExportDialog .pdfColorBox {
      display: inline-block;
      width: 14px;
      height: 14px;
      border: 1px solid #999999;
      border-radius: 3px;
      margin-right: 5px;
      vertical-align: middle;
    }
    /* 確認画面下部のボタン */
    #pdfExportDialog .pdfActions {
      display: flex;
      gap: 10px;
      margin-top: 20px;
    }

    #pdfExportDialog .pdfActions button {
      flex: 1;
      padding: 11px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 14px;
    }

    #pdfCancelButton {
      background: #e5e5e5;
      color: #222222;
    }

    #pdfConfirmButton {
      background: #2676d9;
      color: white;
    }

  `;

  document.head.appendChild(style);


  // 確認画面のHTML
  const overlay = document.createElement("div");

  overlay.id = "pdfExportOverlay";

  overlay.innerHTML = `

    <div id="pdfExportDialog"
         role="dialog"
         aria-modal="true"
         aria-labelledby="pdfExportTitle">

      <h3 id="pdfExportTitle">PDF出力の確認</h3>

      <p class="pdfDescription">
        照明演出プランシートを作成します。<br>
        以下の情報を確認・編集してください。
      </p>

      <!-- 曲名 -->
      <div class="pdfField">
        <label for="pdfSongTitle">曲名</label>
        <input type="text"
               id="pdfSongTitle"
               placeholder="曲名を入力">
      </div>

      <!-- バンド人数 -->
      <div class="pdfField">
        <label for="pdfBandCount">バンド人数</label>
        <input type="number"
               id="pdfBandCount"
               min="0"
               step="1"
               placeholder="人数を入力">
      </div>

      <!-- 使用楽器 -->
      <div class="pdfField">
        <label for="pdfInstruments">使用楽器・数量</label>
        <textarea id="pdfInstruments"
          placeholder="例：ギター×2、ベース×1、ドラム×1"></textarea>
      </div>

      <!-- マイク本数 -->
      <div class="pdfField">
        <label for="pdfMicrophoneCount">マイク本数</label>
        <input type="number"
               id="pdfMicrophoneCount"
               min="0"
               step="1"
               placeholder="本数を入力">
      </div>

      <!-- 曲の長さ -->
      <div class="pdfField">
        <label for="pdfSongDuration">曲の長さ（秒）</label>
        <input type="number"
               id="pdfSongDuration"
               min="0"
               step="0.1"
               placeholder="例：240">

        <div class="pdfHint">
          ※タイムラインから自動取得・手動修正可能
        </div>
      </div>

      <!-- 部屋のサイズ -->
      <div class="pdfField">

        <h4>部屋のサイズ</h4>

        <div class="pdfRoomInfo">

          <div class="pdfRoomItem">
            <div class="pdfRoomLabel">横幅</div>
            <div class="pdfRoomValue"
                 id="pdfRoomWidth">—</div>
          </div>

          <div class="pdfRoomItem">
            <div class="pdfRoomLabel">奥行き</div>
            <div class="pdfRoomValue"
                 id="pdfRoomDepth">—</div>
          </div>

          <div class="pdfRoomItem">
            <div class="pdfRoomLabel">高さ</div>
            <div class="pdfRoomValue"
                 id="pdfRoomHeight">—</div>
          </div>

        </div>

        <div class="pdfHint">
          ※現在の部屋の設定から自動取得
        </div>

      </div>

      <!-- 備考 -->
      <div class="pdfField">
        <label for="pdfNotes">備考・演出の要望</label>
        <textarea id="pdfNotes"
          placeholder="例：サビでステージ全体を明るくしたい"></textarea>
      </div>
      <!-- 配置図 -->
      <div class="pdfField">
        <h4>照明器具・家具・人物の配置図</h4>
        <div id="pdfStageDiagramPreview">今後実装予定</div>
      </div>
      <!-- 照明器具の設置情報一覧 -->
      <div class="pdfField">
        <h4>照明器具の設置情報一覧</h4>
        <div id="pdfInstallationPreview">今後実装予定</div>
      </div>
      <!-- タイムライン演出一覧 -->
      <div class="pdfField">
        <h4>照明演出一覧（時間順）</h4>
        <div class="pdfHint" style="margin-bottom: 8px;">
          ※歌詞・曲構成の欄には、歌詞やイントロ、
          サビ、楽器の入りなどを自由に入力できます。<br>
          ※同じ時間の演出には同じ入力内容が反映されます。
          入力は任意です。
        </div>
        <div id="pdfTimelinePreview">
          今後実装予定
        </div>
      </div>

      <!-- ボタン -->
      <div class="pdfActions">

        <button type="button" id="pdfCancelButton">
          キャンセル
        </button>

        <button type="button" id="pdfConfirmButton">
          PDF出力
        </button>

      </div>

    </div>

  `;

  document.body.appendChild(overlay);


  // 曲の長さを手動編集した場合
  document.getElementById("pdfSongDuration")
    .addEventListener("input", function() {

      pdfDurationManuallyEdited = true;

    });


  // キャンセルボタン
  document.getElementById("pdfCancelButton")
    .addEventListener("click", closePdfExportDialog);


  // PDF出力ボタン
  document.getElementById("pdfConfirmButton")
    .addEventListener("click", confirmPdfExport);


  // 背景クリックで閉じる
  overlay.addEventListener("click", function(event) {

    if (event.target === overlay) {
      closePdfExportDialog();
    }

  });


  // Escapeキーで閉じる
  document.addEventListener("keydown", function(event) {

    if (
      event.key === "Escape" &&
      overlay.style.display === "flex"
    ) {
      closePdfExportDialog();
    }

  });

}

/*確認画面を開く*/
function openPdfExportDialog() {
  initializePdfExportDialog();
  const overlay =document.getElementById("pdfExportOverlay");
  if (!overlay) return;
  // 前回入力した内容を復元
  document.getElementById("pdfSongTitle").value =
    pdfExportData.songTitle;
  document.getElementById("pdfBandCount").value =
    pdfExportData.bandCount;
  document.getElementById("pdfInstruments").value =
    pdfExportData.instruments;
  document.getElementById("pdfMicrophoneCount").value =
    pdfExportData.microphoneCount;
  document.getElementById("pdfSongDuration").value =
    pdfExportData.songDuration;
  document.getElementById("pdfNotes").value =
    pdfExportData.notes;
  // 現在のシミュレーターの情報を反映
  applyIndexPdfAutoData();
  updatePdfStageDiagramPreview();
  updatePdfInstallationPreview();
  updatePdfTimelinePreview();
  // 確認画面を表示
  overlay.style.display = "flex";
  document.getElementById("pdfSongTitle").focus();
}

/* 入力内容を保持*/
function savePdfExportInputs() {
  pdfExportData = {
    songTitle:
      document.getElementById("pdfSongTitle").value,
    bandCount:
      document.getElementById("pdfBandCount").value,
    instruments:
      document.getElementById("pdfInstruments").value,
    microphoneCount:
      document.getElementById("pdfMicrophoneCount").value,
    songDuration:
      document.getElementById("pdfSongDuration").value,
    notes:
      document.getElementById("pdfNotes").value
  };
}

/*確認画面を閉じる*/
function closePdfExportDialog() {
  const overlay =document.getElementById("pdfExportOverlay");
  if (!overlay) return;
  // 入力内容を一時保持
  savePdfExportInputs();
  overlay.style.display = "none";

}

/*PDF用の照明器具の設置情報一覧*/
function createIndexPdfInstallationTable() {
  const lights = getIndexPdfInstallationData();
  if (lights.length === 0) {
    return "<p>照明器具が配置されていません。</p>";
  }
  const rows = lights.map(light => {
    return `
      <tr>
        <td>
          ${escapeIndexPdfSvgText(light.label)}
        </td>
        <td>
          ${escapeIndexPdfSvgText(light.name)}
        </td>
        <td>
          ${escapeIndexPdfSvgText(light.mountName)}
        </td>
        <td>
          ${formatIndexPdfDistance(light.distanceFromLeft)}
        </td>
        <td>
          ${formatIndexPdfDistance(light.distanceFromBack)}
        </td>
        <td>
          ${formatIndexPdfDistance(light.height)}
        </td>
      </tr>
    `;
  }).join("");
  return `
    <table class="pdfPrintTable">
      <thead>
        <tr>
          <th style="width:9%;">略称</th>
          <th style="width:27%;">ライト名</th>
          <th style="width:16%;">設置場所</th>
          <th style="width:16%;">左壁から</th>
          <th style="width:16%;">奥壁から</th>
          <th style="width:16%;">高さ</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <p class="pdfPrintHint">
      ※距離は照明器具のモデルの基準位置を示しています。
    </p>
  `;
}

/*PDF用の照明演出一覧*/
function createIndexPdfCueTable() {
  const timeline = getIndexPdfTimelineData();
  if (timeline.length === 0) {
    return "<p>照明演出が登録されていません。</p>";
  }
  const rows = timeline.map(item => {
    // 色の表示
    let colorHtml = "—";
    if (item.isOn || item.isBlink) {
      const safeColor =/^#[0-9a-fA-F]{6}$/.test(item.color)
          ? item.color
          : "#ffffff";
      colorHtml = `
        <span class="pdfPrintColorBox"
              style="background-color:${safeColor};">
        </span>
        ${escapeIndexPdfSvgText(item.colorName)}
      `;
    }
    return `
      <tr>
        <td>
          ${formatPdfSeconds(item.time)}秒
        </td>
        <td class="pdfPrintLyrics">
          ${escapeIndexPdfSvgText(item.lyrics || "")}
        </td>
        <td>
          ${escapeIndexPdfSvgText(item.target)}
        </td>
        <td>
          ${escapeIndexPdfSvgText(item.effect)}
        </td>
        <td>
          ${colorHtml}
        </td>
      </tr>
    `;
  }).join("");
  return `
    <table class="pdfPrintTable pdfPrintCueTable">
      <thead>
        <tr>
          <th style="width:11%;">時間</th>
          <th style="width:27%;">歌詞・曲構成</th>
          <th style="width:23%;">ライト</th>
          <th style="width:25%;">演出内容</th>
          <th style="width:14%;">色</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;
}

/* =========================================
   PDF全体のレイアウトを作成
   ========================================= */

function createIndexPdfDocument() {

  // 現在の基本情報を取得
  const data = pdfExportData;

  const autoData = getIndexPdfAutoData();

  const lights = getIndexPdfLightData();


  // 空欄の場合の表示
  const displayValue = value => {

    return escapeIndexPdfSvgText(
      String(value ?? "").trim() || "未入力"
    );

  };


  // ライトの略称と名前の一覧
  const lightNames = lights.map(light => {

    return `
      <div>
        ${escapeIndexPdfSvgText(light.label)}：
        ${escapeIndexPdfSvgText(light.name)}
      </div>
    `;

  }).join("");


  // PDF出力用の要素を作成
  const root = document.createElement("div");

  root.id = "indexPdfPrintRoot";


  // PDF専用のHTML・CSS
  root.innerHTML = `

    <style>

      #indexPdfPrintRoot {

        width: 190mm;
        padding: 5mm;

        box-sizing: border-box;

        background: #ffffff;
        color: #222222;

        font-family:
          "Yu Gothic",
          "Meiryo",
          sans-serif;

        font-size: 10pt;
        line-height: 1.5;

        text-align: left;

      }


      #indexPdfPrintRoot h1 {

        font-size: 19pt;
        text-align: center;

        margin: 0 0 6mm;
        padding-bottom: 3mm;

        border-bottom: 2px solid #555555;

      }


      #indexPdfPrintRoot h2 {

        font-size: 12pt;

        margin: 5mm 0 3mm;
        padding: 2mm;

        background: #eeeeee;

      }


      #indexPdfPrintRoot .pdfPrintInfo p {

        margin: 1.5mm 0;

        white-space: pre-wrap;
        overflow-wrap: anywhere;

      }


      #indexPdfPrintRoot .pdfPrintDiagram {

        display: flex;

        justify-content: center;

        align-items: center;

        width: 100%;

        margin: 0;

        padding: 0;

        box-sizing: border-box;

      }


      #indexPdfPrintRoot .pdfPrintDiagram svg {

        display: block;

        width: 135mm;
        max-width: 100%;

        height: auto;

        margin: 0;

        padding: 0;

        flex-shrink: 0;

      }


      #indexPdfPrintRoot .pdfPrintLegend {

        font-size: 8pt;
        text-align: center;

        margin-top: 2mm;

      }


      #indexPdfPrintRoot .pdfPrintLightNames {

        font-size: 8pt;
        margin-top: 2mm;

      }


      #indexPdfPrintRoot .pdfPrintTable {

        width: 100%;

        border-collapse: collapse;
        table-layout: fixed;

        font-size: 8.5pt;

      }


      #indexPdfPrintRoot .pdfPrintTable th,
      #indexPdfPrintRoot .pdfPrintTable td {

        border: 1px solid #aaaaaa;

        padding: 1.8mm;

        text-align: left;
        vertical-align: top;

        overflow-wrap: anywhere;

      }


      #indexPdfPrintRoot .pdfPrintTable th {

        background: #eeeeee;

      }


      #indexPdfPrintRoot .pdfPrintCueTable td:first-child {

        white-space: nowrap;

      }


      #indexPdfPrintRoot .pdfPrintLyrics {

        white-space: pre-wrap;

      }
      #indexPdfPrintRoot .pdfPrintColorBox {
        display: inline-block;
        width: 3mm;
        height: 3mm;
        border: 1px solid #999999;
        margin-right: 1mm;
        vertical-align: middle;
      }
      #indexPdfPrintRoot .pdfPrintHint {

        font-size: 8pt;
        color: #666666;

      }


      /* 複数ページ用のタイトル */

      #indexPdfPrintRoot .pdfContinuationTitle {

        font-size: 15pt;

        text-align: center;

        margin: 0 0 4mm;

        padding-bottom: 2mm;

        border-bottom: 1px solid #555555;

      }


      /* 2ページ目以降の曲名 */

      #indexPdfPrintRoot .pdfContinuationSong {

        font-size: 9pt;

        margin: 0 0 4mm;

        overflow-wrap: anywhere;

      }


      /* 表の行を途中で分割しない */

      #indexPdfPrintRoot .pdfPrintTable tr {

        break-inside: avoid;

        page-break-inside: avoid;

      }


    </style>
    <!-- タイトル -->
    <h1>照明演出プランシート</h1>
    <!-- 基本情報 -->
    <h2>基本情報</h2>
    <div class="pdfPrintInfo">
      <p>
        <strong>曲名：</strong>${displayValue(data.songTitle)}
      </p>
      <p>
        <strong>バンド人数：</strong>${displayValue(data.bandCount)}${data.bandCount !== "" ? "名" : ""}
      </p>
      <p>
        <strong>使用楽器：</strong>${displayValue(data.instruments)}
      </p>
      <p>
        <strong>マイク本数：</strong>${displayValue(data.microphoneCount)}${data.microphoneCount !== "" ? "本" : ""}
      </p>
      <p>
        <strong>曲の長さ：</strong>${displayValue(data.songDuration)}${data.songDuration !== "" ? "秒" : ""}
      </p>
      <p>
        <strong>部屋サイズ：</strong>
        横幅${displayValue(autoData.roomWidth)}m ×
        奥行き${displayValue(autoData.roomDepth)}m ×
        高さ${displayValue(autoData.roomHeight)}m
      </p>
      <p>
        <strong>備考：</strong>${displayValue(data.notes)}
      </p>
    </div>
    <!-- 照明器具・家具・人物の配置図 -->
    <h2>照明器具・家具・人物の配置図</h2>

    <div class="pdfPrintDiagram">
      ${createIndexPdfStageDiagram()}
    </div>

    <!-- 配置図の凡例 -->
    <div class="pdfPrintLegend">

      ML：ムービングライト ／
      TL：テープライト ／
      SL：スマートライト

      <br>

      P：ピアノ ／
      C：椅子 ／
      H：人物（矢印は正面方向）

      <br>

      破線の丸：天井に設置されたライト

    </div>
    <!-- ライトの略称と名前 -->
    <div class="pdfPrintLightNames">
      ${lightNames}
    </div>
    <!-- 照明器具の設置情報一覧 -->
    <h2>照明器具の設置情報一覧</h2>
    ${createIndexPdfInstallationTable()}
    <!-- 照明演出一覧 -->
    <h2>照明演出一覧（時間順）</h2>
    ${createIndexPdfCueTable()}
  `;
  return root;
}

/* =========================================
   PDFの内容をページごとに分割する
   ========================================= */

function paginateIndexPdf(
  root,
  contentWidth,
  contentHeight
) {

  // PDF用CSSを取得
  const styleElement =
    root.querySelector("style");


  // 元のPDFの内容を取得
  const originalElements =
    Array.from(root.children).filter(element => {

      return element.tagName !== "STYLE";

    });


  // A4用紙に収まる高さをピクセルに換算
  const rootWidth =
    root.getBoundingClientRect().width;

  const maxPageHeight =
    rootWidth * contentHeight / contentWidth;


  // 分割したページを保持
  const pages = [];


  // 一時的に内容を空にする
  root.replaceChildren(styleElement);


  // 現在のページに本文があるか
  let hasContent = false;


  // 現在のページが用紙に収まるか確認
  function fitsPage() {

    return (
      root.getBoundingClientRect().height
      <= maxPageHeight - 2
    );

  }


  // 現在のページを保存
  function savePage() {

    if (!hasContent) return;

    const elements =
      Array.from(root.children)
        .filter(element => {

          return element.tagName !== "STYLE";

        })
        .map(element => {

          return element.cloneNode(true);

        });

    pages.push(elements);

  }


  // 新しいページを開始
  function startNewPage() {

    savePage();

    root.replaceChildren(styleElement);


    // 続きのページのタイトル
    const title = document.createElement("h1");

    title.className = "pdfContinuationTitle";

    title.textContent =
      "照明演出プランシート（続き）";

    root.appendChild(title);


    // 曲名
    const song = document.createElement("p");

    song.className = "pdfContinuationSong";

    song.textContent =
      "曲名：" +
      (pdfExportData.songTitle || "未入力");

    root.appendChild(song);


    hasContent = false;

  }


  // 通常の要素をページに追加
  function appendBlock(elements) {

    const previousHasContent = hasContent;


    elements.forEach(element => {

      root.appendChild(element);

    });


    // 用紙に収まらない場合
    if (!fitsPage() && previousHasContent) {

      elements.forEach(element => {

        element.remove();

      });


      // 次のページへ移動
      startNewPage();


      elements.forEach(element => {

        root.appendChild(element);

      });

    }

    hasContent = true;

  }


  // 表を行単位で分割
  function appendTable(sourceTable, heading) {

    const sourceBody =
      sourceTable.querySelector("tbody");

    const rows = sourceBody
      ? Array.from(sourceBody.rows)
      : [];


    // 表の枠と見出しだけを作成
    function createTablePart() {

      const table =
        sourceTable.cloneNode(true);

      const body =
        table.querySelector("tbody");

      if (body) {
        body.replaceChildren();
      }

      return table;

    }


    // 空の表の場合
    if (rows.length === 0) {

      const blocks = [];

      if (heading) {
        blocks.push(heading);
      }

      blocks.push(sourceTable);

      appendBlock(blocks);

      return;

    }


    let tablePart = null;

    let tableBody = null;


    // 新しい表を開始
    function startTable(continued) {

      let currentHeading = null;


      // 表のタイトルを追加
      if (heading) {

        currentHeading =
          heading.cloneNode(true);

        if (continued) {

          currentHeading.textContent +=
            "（続き）";

        }

        root.appendChild(currentHeading);

      }


      // 見出し付きの表を追加
      tablePart = createTablePart();

      tableBody =
        tablePart.querySelector("tbody");

      root.appendChild(tablePart);

      return currentHeading;

    }


    // 最初の表を作成
    let currentHeading = startTable(false);


    // 1行ずつ追加して高さを確認
    rows.forEach((sourceRow, index) => {

      const row =
        sourceRow.cloneNode(true);

      tableBody.appendChild(row);


      // 用紙に収まる場合
      if (fitsPage()) {

        hasContent = true;

        return;

      }


      // 用紙に収まらない行を一度取り除く
      row.remove();


      // 現在の表に他の行がある場合
      if (tableBody.rows.length > 0) {

        // 新しいページへ
        startNewPage();

        currentHeading = startTable(true);

        tableBody.appendChild(row);

        hasContent = true;

        return;

      }


      // 表の最初の行から収まらない場合
      if (hasContent) {

        tablePart.remove();

        if (currentHeading) {
          currentHeading.remove();
        }


        startNewPage();

        currentHeading =
          startTable(index > 0);

        tableBody.appendChild(row);

        hasContent = true;

        return;

      }


      // 1行だけでも用紙より大きい場合
      // 行を分断せず、そのページに残す
      tableBody.appendChild(row);

      hasContent = true;

    });

  }


  // 元のPDFの内容を順番に処理
  for (
    let i = 0;
    i < originalElements.length;
    i++
  ) {

    const element = originalElements[i];

    const nextElement =
      originalElements[i + 1];


    // 見出しの直後に表がある場合
    if (
      element.tagName === "H2" &&
      nextElement &&
      nextElement.tagName === "TABLE"
    ) {

      appendTable(nextElement, element);

      i++;

      continue;

    }


    // 見出しと次の内容をまとめて配置
    if (
      element.tagName === "H2" &&
      nextElement
    ) {

      appendBlock([
        element,
        nextElement
      ]);

      i++;

      continue;

    }


    // 見出しのない表
    if (element.tagName === "TABLE") {

      appendTable(element, null);

      continue;

    }


    // その他の要素
    appendBlock([element]);

  }


  // 最後のページを保存
  savePage();


  // ページの情報を返す
  return pages;

}

/* =========================================
   PDFを生成して別タブで表示
   複数ページ対応版
   ========================================= */

async function generateIndexPdf() {

  // ライブラリの読み込み確認
  if (
    typeof html2canvas === "undefined" ||
    !window.jspdf
  ) {

    alert(
      "PDF生成用のライブラリが読み込まれていません。"
    );

    return;

  }


  // PDF表示用のタブを開く
  const pdfTab = window.open("", "_blank");

  if (!pdfTab) {

    alert(
      "ポップアップがブロックされています。"
    );

    return;

  }


  pdfTab.document.title = "PDF生成中";

  pdfTab.document.body.textContent =
    "PDFを生成しています。しばらくお待ちください。";


  let pdfElement = null;


  try {

    // PDF用のHTMLを作成
    pdfElement = createIndexPdfDocument();


    // 一時的に画面上に配置
    pdfElement.style.position = "fixed";

    pdfElement.style.top = "0";

    pdfElement.style.left = "0";

    pdfElement.style.zIndex = "20000";

    pdfElement.style.pointerEvents = "none";


    document.body.appendChild(pdfElement);


    // フォントの読み込みを待つ
    if (document.fonts) {

      await document.fonts.ready;

    }


    // jsPDFを取得
    const { jsPDF } = window.jspdf;


    // A4縦向きのPDFを作成
    const pdf = new jsPDF({

      orientation: "portrait",

      unit: "mm",

      format: "a4"

    });


    // ページサイズ
    const pageWidth =
      pdf.internal.pageSize.getWidth();

    const pageHeight =
      pdf.internal.pageSize.getHeight();


    // ページの余白
    const margin = 10;


    // ページ番号用の領域
    const footerSpace = 8;


    // PDFに使用できる領域
    const contentWidth =
      pageWidth - margin * 2;

    const contentHeight =
      pageHeight - margin * 2 - footerSpace;


    // PDFの内容をページごとに分割
    const pages = paginateIndexPdf(

      pdfElement,

      contentWidth,

      contentHeight

    );


    // PDF用のCSSを取得
    const styleElement =
      pdfElement.querySelector("style");


    // ページ数を確認
    console.log(
      "PDFのページ数:",
      pages.length
    );


    // ページごとに画像化する
    for (
      let i = 0;
      i < pages.length;
      i++
    ) {

      // 現在のページの内容を表示
      pdfElement.replaceChildren(

        styleElement,

        ...pages[i].map(element => {

          return element.cloneNode(true);

        })

      );


      // PDF生成中の進捗をコンソールに表示
      console.log(
        "PDFを生成しています：" +
        (i + 1) + " / " +
        pages.length + "ページ"
      );


      // レイアウトの計算を確定させる
      pdfElement.getBoundingClientRect();


      // 1ページ分を画像化
      const canvas = await html2canvas(

        pdfElement,

        {

          scale: 2,

          useCORS: true,

          backgroundColor: "#ffffff",

          logging: false

        }

      );


      // 画像データを取得
      const imageData =
        canvas.toDataURL("image/png");


      // 2ページ目以降はページを追加
      if (i > 0) {

        pdf.addPage();

      }


      // 縦横比を維持して画像サイズを計算
      const imageScale = Math.min(

        contentWidth / canvas.width,

        contentHeight / canvas.height

      );


      const imageWidth =
        canvas.width * imageScale;

      const imageHeight =
        canvas.height * imageScale;


      // 横方向の中央に配置
      const imageX =
        (pageWidth - imageWidth) / 2;


      // 現在のページに画像を追加
      pdf.addImage(

        imageData,

        "PNG",

        imageX,

        margin,

        imageWidth,

        imageHeight

      );


      // ページ番号を追加
      pdf.setFontSize(9);

      pdf.setTextColor(100);


      pdf.text(

        (i + 1) + " / " + pages.length,

        pageWidth / 2,

        pageHeight - 8,

        {

          align: "center"

        }

      );


      // 使用したキャンバスのメモリを解放
      canvas.width = 0;

      canvas.height = 0;

    }


    // PDFデータを生成
    const pdfBlob = pdf.output("blob");


    // PDF表示用のURLを作成
    const pdfUrl =
      URL.createObjectURL(pdfBlob);


    // 別タブでPDFを表示
    if (!pdfTab.closed) {

      pdfTab.location.replace(pdfUrl);

    } else {

      URL.revokeObjectURL(pdfUrl);

    }


  } catch (error) {

    console.error("PDF生成エラー:", error);


    if (!pdfTab.closed) {

      pdfTab.close();

    }


    alert(
      "PDFの生成に失敗しました。" +
      "F12のコンソールを確認してください。"
    );


  } finally {

    // PDF生成用のHTMLを削除
    if (pdfElement) {

      pdfElement.remove();

    }

  }

}

/* PDF出力ボタンを押したとき */

function confirmPdfExport() {

  // 入力内容を保持
  savePdfExportInputs();


  // PDFを生成
  generateIndexPdf();


  // 確認画面を閉じる
  closePdfExportDialog();

}

/*HTML読み込み完了後に確認画面を準備*/

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializePdfExportDialog
  );

} else {

  initializePdfExportDialog();

}