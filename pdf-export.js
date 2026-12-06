
/*FARM 照明シミュレーターPDF出力機能（第1段階） */
// PDF出力用の入力データ
// ※3D空間のデータとは別に管理する
let pdfExportData = {
  songTitle: "",
  bandCount: "",
  instruments: "",
  microphoneCount: "",
  songDuration: "",
  notes: ""
};


//第2段階：3D空間の情報を自動取得
// 手動で修正した項目を記録する
const pdfManuallyEdited = {
  bandCount: false,
  instruments: false,
  microphoneCount: false,
  songDuration: false
};
// 人数・楽器・マイク・曲の長さを取得
function getFarmPdfAutoData() {
  const result = {
    bandCount: "",
    instruments: "",
    microphoneCount: "",
    songDuration: ""
  };
  // FARMのオブジェクト配列を読み取る
  const farmProps =
    typeof props !== "undefined" && Array.isArray(props)
      ? props
      : [];
  // 人物を数える
  const personCount = farmProps.filter(obj =>
    obj.userData.propType === "person"
  ).length;
  // マイクを数える
  const micCount = farmProps.filter(obj =>
    obj.userData.propType === "microphone"
  ).length;
  // 楽器の数を管理
  const instrumentCounts = {
    "ギター": 0,"ベース": 0,"キーボード": 0,"ドラム": 0
  };

  // 追加した楽器を集計
  farmProps.forEach(obj => {
    const type = obj.userData.propType;
    if (type === "guitar") {
      instrumentCounts["ギター"]++;
    }
    else if (type === "bass") {
      instrumentCounts["ベース"]++;
    }
    else if (
      type === "keyboardStand" ||
      type === "keyboardWear"
    ) {
      instrumentCounts["キーボード"]++;
    }
    else if (type === "drum") {
      instrumentCounts["ドラム"]++;
    }
  });
  // 初期配置されているFARMのドラムも集計
  if (
    typeof scene !== "undefined" &&
    scene &&
    scene.getObjectByName("FARM ドラムセット")
  ) {
    instrumentCounts["ドラム"]++;
  }
  // 楽器の一覧を作成
  const instrumentList = Object.entries(instrumentCounts)
    .filter(([name, count]) => count > 0)
    .map(([name, count]) => name + "×" + count);
  result.instruments = instrumentList.join("、");
  // 配置されていない場合は未入力にする
  // これにより確認画面で入力を促せる
  result.bandCount =
    personCount > 0 ? String(personCount) : "";
  result.microphoneCount =
    micCount > 0 ? String(micCount) : "";
  // タイムラインの長さを取得
  if (
    typeof timelineDuration !== "undefined" &&
    Number.isFinite(Number(timelineDuration)) &&
    Number(timelineDuration) > 0
  ) {
    result.songDuration = String(timelineDuration);
  }
  return result;
}

// 自動取得した情報をPDF確認画面へ反映
function applyFarmPdfAutoData() {
  const autoData = getFarmPdfAutoData();
  const fields = {
    bandCount: "pdfBandCount",
    instruments: "pdfInstruments",
    microphoneCount: "pdfMicrophoneCount",
    songDuration: "pdfSongDuration"
  };
  Object.entries(fields).forEach(([key, id]) => {
    // 手動編集済みの項目は上書きしない
    if (pdfManuallyEdited[key]) return;
    pdfExportData[key] = autoData[key];
    const input = document.getElementById(id);
    if (input) {
      input.value = autoData[key];
    }
  });
}

/* 第3段階：タイムライン情報の自動取得 */
// 色コードから色名を取得
function getPdfColorName(hex) {
  if (!hex) return "未設定";
  const color = hex.toLowerCase();
  const colorNames = {
    "#ffffff": "白","#ff0000": "赤","#00ff00": "緑",
    "#0000ff": "青","#ffff00": "黄","#ff00ff": "紫・ピンク",
    "#00ffff": "水色","#ffa500": "オレンジ","#000000": "黒"
  };
  return colorNames[color] || color.toUpperCase();
}
// 数値を小数第1位まで表示
function formatPdfSeconds(value) {
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toFixed(1)
    : "0.0";
}
// タイムラインの●を取得して時間順に並べる
function getFarmPdfTimelineData() {
  const keyframes = Array.from(
    document.querySelectorAll("#keyframeInner .keyframe")
  );
  const timelineData = keyframes.map((keyframe, index) => {
    const data = keyframe.dataset;
    const time = Number(data.time);
    const isOn = data.isOn === "true";
    const isRandom = data.effectType === "random";
    let effectText = isOn ? "ON" : "OFF";
    // ランダム演出が設定されている場合
    if (isRandom) {
      const duration = formatPdfSeconds(
        data.effectDuration || 3
      );
      const interval = formatPdfSeconds(
        data.randomInterval || 0.5
      );
      effectText =
        "ランダムON/OFF（" +duration + "秒間、切替間隔" +interval + "秒）";
      if (data.randomDirection === "true") {
        effectText += "・光の向き変化あり";
      }
      if (!isOn) {
        effectText = "OFF設定・" + effectText;
      }
    }
    return {
      time: time,target: data.target || "ライト名未設定",
      effect: effectText,isOn: isOn,isRandom: isRandom,
      color: data.color || "#ffffff",
      colorName: getPdfColorName(data.color),
      originalIndex: index
    };
  });
  // 不正な時間のデータを除外して時間順に並べる
  return timelineData
    .filter(item => Number.isFinite(item.time))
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
  const timelineData = getFarmPdfTimelineData();
  // 前回の表示を消す
  container.replaceChildren();
  if (timelineData.length === 0) {
    const message = document.createElement("p");
    message.textContent =
      "タイムラインに●がありません。";
    message.style.color = "#777";
    container.appendChild(message);
    return;
  }

  // 件数表示
  const countText = document.createElement("p");
  countText.textContent =
    "取得した演出：" + timelineData.length + "件";
  countText.style.fontSize = "13px";
  container.appendChild(countText);

  // 表を作成
  const table = document.createElement("table");
  table.className = "pdfTimelineTable";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  ["時間", "ライト", "演出内容", "色"].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  timelineData.forEach(item => {

    const tr = document.createElement("tr");

    // 時間
    const timeCell = document.createElement("td");
    timeCell.textContent =
      formatPdfSeconds(item.time) + "秒";
    tr.appendChild(timeCell);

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

    if (item.isOn || item.isRandom) {

      const colorBox = document.createElement("span");
      colorBox.className = "pdfColorBox";

      // 不正な色指定は使わない
      if (/^#[0-9a-fA-F]{6}$/.test(item.color)) {
        colorBox.style.backgroundColor = item.color;
      }

      const colorText = document.createElement("span");
      colorText.textContent = item.colorName;

      colorCell.appendChild(colorBox);
      colorCell.appendChild(colorText);

    } else {
      colorCell.textContent = "—";
    }

    tr.appendChild(colorCell);
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  container.appendChild(table);
}


/* 第4段階：2Dステージ配置図*/
// PDF用の配置図を保持する
let pdfStageDiagramSvg = "";
// SVGの文字を安全に表示する
function escapePdfSvgText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;","<": "&lt;",">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  }[char]));
}
// 楽器の種類を短い名前に変換
function getPdfInstrumentLabel(type) {
  const labels = {
    guitar: "Gt",bass: "Ba",keyboardStand: "Key",
    keyboardWear: "Key",drum: "Dr"
  };
  return labels[type] || "";
}
// 3D座標を配置図上の座標に変換
function getPdfStagePoint(position) {
  const width = FARM_STAGE.width;
  const depth = FARM_STAGE.depth;
  // FARMのステージ中心位置
  const centerZ =-roomDepth / 2 + depth / 2 + 0.25;
  // 配置図の描画範囲
  const left = 35;
  const top = 25;
  const drawWidth = 530;
  const drawHeight = 270;
  // X：左から右
  const x = left +(position.x / width + 0.5) * drawWidth;
  // Z：奥から手前
  const y = top +
    ((position.z - centerZ) / depth + 0.5)* drawHeight;
  return { x, y };
}
// ステージ配置図を作成
function createFarmPdfStageDiagram() {
  const farmProps =
    typeof props !== "undefined" && Array.isArray(props)
      ? props
      : [];
  const people = farmProps.filter(obj =>
    obj.userData.propType === "person"
  );
  const instruments = farmProps.filter(obj =>
    ["guitar", "bass", "keyboardStand",
     "keyboardWear", "drum"].includes(
       obj.userData.propType
     )
  );
  const microphones = farmProps.filter(obj =>
    obj.userData.propType === "microphone"
  );
  const parts = [];
  // 背景・ステージ
  parts.push(`
    <rect x="1" y="1" width="598" height="328"
      rx="8" fill="#38475c"
      stroke="#91a3b9" stroke-width="2"/>
    <text x="300" y="18" text-anchor="middle"
      fill="#cbd5e1" font-size="12">
      ステージ奥
    </text>
    <text x="300" y="319" text-anchor="middle"
      fill="#cbd5e1" font-size="12">
      観客側
    </text>
  `);
  // 初期配置のドラム
  const fixedDrums =scene.getObjectByName("FARM ドラムセット");
  if (fixedDrums) {
    const p = getPdfStagePoint(fixedDrums.position);
    parts.push(`
      <g transform="translate(${p.x},${p.y})">
        <rect x="-39" y="-20" width="78" height="55"
          rx="5" fill="#71849b"
          stroke="#c2cfdf" stroke-width="2"/>
        <circle cx="0" cy="17" r="13"
          fill="#d9e5f3"/>
        <circle cx="-19" cy="-4" r="12"
          fill="#d9e5f3"/>
        <circle cx="19" cy="-4" r="12"
          fill="#d9e5f3"/>
        <text x="0" y="52" text-anchor="middle"
          font-size="14" fill="white">
          ドラム
        </text>
      </g>
    `);
  }
  // 追加した人物
  people.forEach(person => {

    const p = getPdfStagePoint(person.position);
    const personName = person.userData.name;

    // この人物に割り当てられた楽器
    const assigned = instruments.filter(obj =>
      obj.userData.assignedPerson === personName
    );

    const labels = [...new Set(
      assigned.map(obj =>
        getPdfInstrumentLabel(obj.userData.propType)
      ).filter(Boolean)
    )];

    // ドラム担当かどうかを判定
    const isDrummer =
      person.userData.assignedInstrument === "drum" ||
      person.userData.instrumentType === "drum" ||
      person.userData.isDrummer === true ||
      assigned.some(obj =>
        obj.userData.propType === "drum"
      );

    // ドラム担当なら Dr を追加
    if (isDrummer && !labels.includes("Dr")) {
      labels.push("Dr");
    }

    // この人物に割り当てられたマイクがあるか確認
    const hasMicrophone = microphones.some(mic =>
      mic.userData.assignedPerson === personName
    );

    if (hasMicrophone) {
      labels.push("Vo");
    }

    const label = labels.length
      ? labels.join(" / ")
      : "人物";

    // ドラム担当だけ文字を丸の上に表示
    const labelY = isDrummer
      ? p.y - 28
      : p.y + 37;

    parts.push(`
      <g>

        <circle cx="${p.x}" cy="${p.y}" r="18"
          fill="#dce9f8"
          stroke="#9eb4ce" stroke-width="2"/>

        <text x="${p.x}" y="${labelY}"
          text-anchor="middle"
          font-size="14" font-weight="bold"
          fill="white">
          ${escapePdfSvgText(label)}
        </text>

      </g>
    `);

  });
  // 人物に割り当てられていない楽器
  instruments.forEach(obj => {
    if (
      obj.userData.assignedPerson &&people.some(person =>
        person.userData.name ===obj.userData.assignedPerson
      )
    ) {
      return;
    }
    const p = getPdfStagePoint(obj.position);
    const label = getPdfInstrumentLabel(
      obj.userData.propType
    );
    parts.push(`
      <g>
        <rect x="${p.x - 13}" y="${p.y - 13}"
          width="26" height="26" rx="4"
          fill="#dce9f8"
          stroke="#9eb4ce" stroke-width="2"/>
        <text x="${p.x}" y="${p.y + 30}"
          text-anchor="middle"
          font-size="13" fill="white">
          ${escapePdfSvgText(label)}
        </text>
      </g>
    `);
  });
  // マイク
  microphones.forEach(mic => {
    // 人物に割り当てられているマイクは個別表示しない
    const assignedPersonExists = people.some(person =>
      person.userData.name === mic.userData.assignedPerson
    );
    if (assignedPersonExists) {
      return;
    }
    const p = getPdfStagePoint(mic.position);
    parts.push(`
      <g>
        <circle cx="${p.x}" cy="${p.y}" r="7"
          fill="#f5b942"
          stroke="white" stroke-width="1.5"/>
        <text x="${p.x}" y="${p.y + 20}"
          text-anchor="middle"
          font-size="11" fill="#f5b942">
          Mic
        </text>
      </g>
    `);
  });
  // 完成したSVG
  pdfStageDiagramSvg = `
    <svg xmlns="http://www.w3.org/2000/svg"
      width="600" height="330"
      viewBox="0 0 600 330">
      ${parts.join("")}
    </svg>
  `;
  return pdfStageDiagramSvg;
}

// 確認画面に配置図を表示
function updateFarmPdfStageDiagram() {
  const preview = document.getElementById(
    "pdfStageDiagramPreview"
  );
  if (!preview) return;
  preview.innerHTML = createFarmPdfStageDiagram();
}

// 確認画面を初期化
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
      max-width: 480px;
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
    /* タイムライン一覧の表示領域 */
    #pdfTimelinePreview {
      max-height: 260px;
      overflow: auto;
      border: 1px solid #cccccc;
      border-radius: 6px;
      background: #ffffff;
    }
    /* タイムライン一覧の表 */
    #pdfExportDialog .pdfTimelineTable {
    width: 100%;
    min-width: 440px;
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
    /* PDF用ステージ配置図 */
    #pdfStageDiagramPreview {
      width: 100%;
      background: #38475c;
      border-radius: 6px;
      overflow: hidden;
      margin: 10px 0;
    }
    #pdfStageDiagramPreview svg {
      display: block;
      width: 100%;
      height: auto;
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

      <div class="pdfField">
        <label for="pdfSongTitle">曲名</label>
        <input type="text" id="pdfSongTitle"
               placeholder="曲名を入力">
      </div>

      <div class="pdfField">
        <label for="pdfBandCount">バンド人数</label>
        <input type="number" id="pdfBandCount"
               min="0" step="1" placeholder="人数を入力">
        <div class="pdfHint">
          ※今後、3D空間から自動取得します
        </div>
      </div>

      <div class="pdfField">
        <label for="pdfInstruments">使用楽器・数量</label>
        <textarea id="pdfInstruments"
          placeholder="例：ギター×2、ベース×1、ドラム×1"></textarea>
        <div class="pdfHint">
          ※今後、3D空間から自動取得します
        </div>
      </div>

      <div class="pdfField">
        <label for="pdfMicrophoneCount">マイク本数</label>
        <input type="number" id="pdfMicrophoneCount"
               min="0" step="1" placeholder="本数を入力">
      </div>

      <div class="pdfField">
        <label for="pdfSongDuration">曲の長さ（秒）</label>
        <input type="number" id="pdfSongDuration"
               min="0" step="0.1"
               placeholder="例：240">
        <div class="pdfHint">
          ※今後、タイムラインから自動取得します
        </div>
      </div>

      <div class="pdfField">
        <label for="pdfNotes">備考・演出の要望</label>
        <textarea id="pdfNotes"
          placeholder="例：サビでステージ全体を明るくしたい"></textarea>
      </div>
      <!-- 2Dステージ配置図 -->
      <div class="pdfField">
        <h4>ステージ配置図</h4>
        <p class="pdfHint">
          3D空間の人物・楽器・マイクの位置を自動反映しています。
        </p>
        <div id="pdfStageDiagramPreview"></div>
      </div>
      <!-- タイムライン演出一覧 -->
      <div class="pdfField">
        <h4>照明演出一覧（時間順）</h4>
        <p class="pdfHint">
          現在のタイムラインから自動取得します。
        </p>
        <div id="pdfTimelinePreview"></div>
      </div>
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
  // 手動編集された項目を記録する
  const editableFields = {
    pdfBandCount: "bandCount",
    pdfInstruments: "instruments",
    pdfMicrophoneCount: "microphoneCount",
    pdfSongDuration: "songDuration"
  };
  Object.entries(editableFields).forEach(([id, key]) => {
    const input = document.getElementById(id);
    input.addEventListener("input", function() {
      pdfManuallyEdited[key] = true;
    });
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


// 確認画面を開く
function openPdfExportDialog() {
  const overlay = document.getElementById("pdfExportOverlay");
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
  applyFarmPdfAutoData();
  updatePdfTimelinePreview();
  updateFarmPdfStageDiagram();
  overlay.style.display = "flex";
  document.getElementById("pdfSongTitle").focus();
}

// 入力内容をPDF用データへ保存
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


// 確認画面を閉じる
function closePdfExportDialog() {
  const overlay = document.getElementById("pdfExportOverlay");
  if (!overlay) return;
  // 入力内容を一時保持
  savePdfExportInputs();
  overlay.style.display = "none";
}


/* =========================================
   第5段階：PDFファイルの生成
   ========================================= */

// PDFに表示する文字のHTML特殊文字を変換
function escapePdfHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}


// PDF用の色表示を作成
function createPdfColorHtml(item) {

  if (!item.isOn && !item.isRandom) {
    return "—";
  }

  const color = /^#[0-9a-fA-F]{6}$/.test(item.color)
    ? item.color
    : "#ffffff";

  return `
    <span style="
      display:inline-block;
      width:11px;
      height:11px;
      background:${color};
      border:1px solid #999;
      margin-right:5px;
      vertical-align:middle;
    "></span>
    ${escapePdfHtml(item.colorName)}
  `;
}


// 照明演出一覧の表を作成
function createPdfCueTable(items) {

  const rows = items.map(item => `
    <tr>
      <td>${escapePdfHtml(formatPdfSeconds(item.time))}秒</td>
      <td>${escapePdfHtml(item.target)}</td>
      <td>${escapePdfHtml(item.effect)}</td>
      <td>${createPdfColorHtml(item)}</td>
    </tr>
  `).join("");

  return `
    <table class="pdfCueTable">
      <colgroup>
        <col style="width:14%">
        <col style="width:25%">
        <col style="width:43%">
        <col style="width:18%">
      </colgroup>
      <thead>
        <tr>
          <th>時間</th>
          <th>ライト</th>
          <th>演出内容</th>
          <th>色</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;
}

// PDF用のページを作成
function createFarmPdfDocument() {
  const data = pdfExportData;
  const timeline = getFarmPdfTimelineData();
  // PDF出力時点の配置図を取得
  const stageSvg = createFarmPdfStageDiagram();
  // 基本情報を表示する
  const basicInfo = `
    <h2>基本情報</h2>
    <div class="pdfInfo">
      <p><strong>曲名：</strong>
        ${escapePdfHtml(data.songTitle || "未入力")}
      </p>
      <p><strong>バンド人数：</strong>
        ${escapePdfHtml(data.bandCount || "未入力")}名
      </p>
      <p><strong>使用楽器：</strong>
        ${escapePdfHtml(data.instruments || "未入力")}
      </p>
      <p><strong>マイク本数：</strong>
        ${escapePdfHtml(data.microphoneCount || "未入力")}本
      </p>
      <p><strong>曲の長さ：</strong>
        ${escapePdfHtml(data.songDuration || "未入力")}秒
      </p>
      <p><strong>備考・演出の要望：</strong></p>
      <p class="pdfNotes">
        ${escapePdfHtml(data.notes || "なし")}
      </p>
    </div>
  `;
  // 1ページ目には最大8件、
  // 2ページ目以降には最大16件を表示
  const firstPageItems = timeline.slice(0, 8);
  const remainingItems = timeline.slice(8);
  let pages = `
    <section class="pdfPage">
      <h1>照明演出プランシート</h1>
      ${basicInfo}
      <h2>ステージ配置図</h2>
      <div class="pdfStageDiagram">
        ${stageSvg}
      </div>
      <h2>照明演出一覧（時間順）</h2>
      ${
        timeline.length > 0
          ? createPdfCueTable(firstPageItems)
          : "<p>照明演出は登録されていません。</p>"
      }
    </section>
  `;
  // 2ページ目以降
  for (let i = 0; i < remainingItems.length; i += 16) {
    const pageItems = remainingItems.slice(i, i + 16);
    pages += `
      <section class="pdfPage">
        <h1>照明演出一覧（続き）</h1>
        <p class="pdfSubTitle">
          ${escapePdfHtml(data.songTitle || "曲名未入力")}
        </p>
        ${createPdfCueTable(pageItems)}
      </section>
    `;
  }
  // PDF専用のHTML要素
  const root = document.createElement("div");
  root.id = "farmPdfDocument";
  root.innerHTML = `
    <style>
      #farmPdfDocument {
        width: 190mm;
        background: white;
        color: #222;
        font-family:
          "Yu Gothic", "Meiryo", sans-serif;
        font-size: 10pt;
        line-height: 1.5;
      }
      #farmPdfDocument * {
        box-sizing: border-box;
      }
      #farmPdfDocument .pdfPage {
        width: 190mm;
        padding: 8mm;
        background: white;
        break-after: page;
        page-break-after: always;
      }
      #farmPdfDocument .pdfPage:last-child {
        break-after: auto;
        page-break-after: auto;
      }
      #farmPdfDocument h1 {
        font-size: 19pt;
        text-align: center;
        margin: 0 0 8mm;
        padding-bottom: 3mm;
        border-bottom: 2px solid #333;
      }
      #farmPdfDocument h2 {
        font-size: 12pt;
        margin: 6mm 0 3mm;
        padding: 2mm;
        background: #eeeeee;
        border-left: 4px solid #555;
      }
      #farmPdfDocument .pdfInfo p {
        margin: 2mm 0;
        overflow-wrap: anywhere;
      }
      #farmPdfDocument .pdfNotes {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        padding: 2mm;
        background: #f7f7f7;
      }
      #farmPdfDocument .pdfStageDiagram {
        width: 100%;
        text-align: center;
      }
      #farmPdfDocument .pdfStageDiagram svg {
        display: block;
        width: 145mm;
        height: auto;
        margin: 0 auto;
      }
      #farmPdfDocument .pdfCueTable {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        font-size: 8.5pt;
      }
      #farmPdfDocument .pdfCueTable th,
      #farmPdfDocument .pdfCueTable td {
        border: 1px solid #999;
        padding: 2mm;
        text-align: left;
        vertical-align: top;
        overflow-wrap: anywhere;
      }
      #farmPdfDocument .pdfCueTable th {
        background: #e8e8e8;
      }
      #farmPdfDocument .pdfCueTable tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }
      #farmPdfDocument .pdfSubTitle {
        margin-bottom: 6mm;
      }
    </style>
    ${pages}
  `;
  return root;
}
// PDF生成と別タブでの表示

async function generateFarmPdf() {

  if (
    typeof html2canvas === "undefined" ||
    typeof window.jspdf === "undefined"
  ) {
    alert("PDF生成ライブラリを読み込めませんでした。");
    return;
  }

  // PDFを表示するタブを先に開く
  const pdfTab = window.open("", "_blank");

  if (!pdfTab) {
    alert("別タブを開けませんでした。");
    return;
  }

  pdfTab.document.body.textContent =
    "PDFを生成しています。しばらくお待ちください。";

  const pdfElement = createFarmPdfDocument();

  // PDF用HTMLを画面内に配置
  pdfElement.style.position = "fixed";
  pdfElement.style.left = "0";
  pdfElement.style.top = "0";
  pdfElement.style.zIndex = "20000";
  pdfElement.style.backgroundColor = "#ffffff";

  document.body.appendChild(pdfElement);

  try {

    // HTMLを画像化
    const canvas = await html2canvas(pdfElement, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false
    });

    // PDFを作成
    const { jsPDF } = window.jspdf;

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 10;

    const contentWidth = pageWidth - margin * 2;

    // 画像をPDF幅に合わせたときの高さ
    const imageHeight =
      canvas.height * contentWidth / canvas.width;

    // 1ページに表示できる画像の高さ
    const contentHeight = pageHeight - margin * 2;

    const imageData = canvas.toDataURL(
      "image/jpeg",
      0.95
    );

    let heightLeft = imageHeight;
    let position = margin;

    // 1ページ目
    pdf.addImage(
      imageData,
      "JPEG",
      margin,
      position,
      contentWidth,
      imageHeight
    );

    heightLeft -= contentHeight;

    // 2ページ目以降
    while (heightLeft > 0.5) {

      pdf.addPage();

      position =
        margin - (imageHeight - heightLeft);

      pdf.addImage(
        imageData,
        "JPEG",
        margin,
        position,
        contentWidth,
        imageHeight
      );

      heightLeft -= contentHeight;
    }

    // PDFをBlob形式で取得
    const pdfBlob = pdf.output("blob");

    const pdfUrl = URL.createObjectURL(pdfBlob);

    // 別タブにPDFを表示
    pdfTab.location.replace(pdfUrl);

    window.addEventListener("pagehide", () => {
      URL.revokeObjectURL(pdfUrl);
    }, { once: true });

  } catch (error) {

    console.error("PDF生成エラー:", error);

    alert(
      "PDFの生成に失敗しました。\n\n" +
      (error.message || String(error))
    );

  } finally {

    // 一時的なHTMLを削除
    pdfElement.remove();
  }
}



// PDF出力ボタンを押したとき
function confirmPdfExport() {
  // 確認画面で編集した情報を保存
  savePdfExportInputs();
  // PDFを生成して別タブで開く
  generateFarmPdf();
  // 確認画面を閉じる
  closePdfExportDialog();
}

// HTMLの読み込み完了後に確認画面を準備
if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializePdfExportDialog
  );
} else {
  initializePdfExportDialog();
}
