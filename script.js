let permissionGranted = false;

// 遊戲狀態：'IDLE'(待機準備甩竿) | 'WAITING'(等待魚上鉤) | 'BITING'(魚咬鉤中) | 'CAUGHT'(展示漁獲)
let gameState = "IDLE";
let catchCount = 0;

// 浮標與魚群視覺變數
let bobberX, bobberY;
let targetBobberY;
let biteTimer = 0;
let biteDeadline = 0;
let fishes = [];
let ripples = [];

// 漁獲種類資料庫
const FISH_TYPES = [
    { name: "小丑魚", size: "15 cm", color: "#ff7b00" },
    { name: "藍倒吊", size: "22 cm", color: "#3a86ff" },
    { name: "黃金鯛", size: "35 cm", color: "#ffbe0b" },
    { name: "深海大章魚", size: "80 cm", color: "#ff006e" },
    { name: "破皮靴（垃圾）", size: "28 cm", color: "#8d6e63" }
];

// DOM 元件
let startBtn, permissionPrompt, hud, scoreText, statusText, catchResult;

function setup() {
    createCanvas(windowWidth, windowHeight);

    startBtn = document.getElementById("start-btn");
    permissionPrompt = document.getElementById("permission-prompt");
    hud = document.getElementById("hud");
    scoreText = document.getElementById("score-text");
    statusText = document.getElementById("status-text");
    catchResult = document.getElementById("catch-result");

    startBtn.addEventListener("click", requestAccess);

    // 降低搖晃觸發門檻，讓甩竿與拉竿更靈敏
    setShakeThreshold(25);

    bobberX = width / 2;
    bobberY = height * 0.55;
    targetBobberY = bobberY;

    // 初始化背景游動的魚影
    for (let i = 0; i < 6; i++) {
        fishes.push({
            x: random(width),
            y: random(height * 0.45, height * 0.85),
            speed: random(0.5, 1.8) * (random() > 0.5 ? 1 : -1),
            size: random(25, 50)
        });
    }
}

// 保留原本的跨平台感測器權限取得邏輯
function requestAccess() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission()
            .then(function (response) {
                if (response == "granted") {
                    activateGame();
                }
            })
            .catch(console.error);
    } else {
        activateGame();
    }
}

function activateGame() {
    permissionGranted = true;
    startBtn.classList.add("hidden");
    permissionPrompt.classList.add("hidden");
    hud.classList.remove("hidden");
    statusText.classList.remove("hidden");
}

function draw() {
    drawOceanBackground();

    if (!permissionGranted) return;

    updateAndDrawFishes();
    updateAndDrawRipples();
    updateGameLogic();
    drawFishingRodAndBobber();
}

// 繪製海洋漸層與波浪
function drawOceanBackground() {
    background(11, 37, 69);
    noStroke();
    fill(19, 64, 116);
    rect(0, height * 0.35, width, height * 0.65);

    // 水面波光
    stroke(141, 153, 174, 60);
    strokeWeight(2);
    for (let y = height * 0.4; y < height; y += 60) {
        let offset = sin(frameCount * 0.03 + y) * 20;
        line(width * 0.1 + offset, y, width * 0.4 + offset, y);
        line(width * 0.6 - offset, y + 25, width * 0.9 - offset, y + 25);
    }
}

// 背景水底魚影
function updateAndDrawFishes() {
    noStroke();
    fill(8, 28, 52, 140);
    for (let f of fishes) {
        f.x += f.speed;
        if (f.x > width + 60) f.x = -60;
        if (f.x < -60) f.x = width + 60;

        push();
        translate(f.x, f.y);
        if (f.speed < 0) scale(-1, 1);
        ellipse(0, 0, f.size, f.size * 0.45);
        triangle(-f.size * 0.4, 0, -f.size * 0.75, -f.size * 0.25, -f.size * 0.75, f.size * 0.25);
        pop();
    }
}

// 水面漣漪特效
function updateAndDrawRipples() {
    noFill();
    for (let i = ripples.length - 1; i >= 0; i--) {
        let r = ripples[i];
        stroke(255, 255, 255, r.alpha);
        strokeWeight(2);
        ellipse(r.x, r.y, r.radius * 2, r.radius * 0.8);
        r.radius += 1.8;
        r.alpha -= 4;
        if (r.alpha <= 0) ripples.splice(i, 1);
    }
}

function updateGameLogic() {
    // 允許玩家微幅左右傾斜手機控制浮標位置
    if (gameState === "WAITING" || gameState === "BITING") {
        let tiltX = map(constrain(rotationY, -30, 30), -30, 30, -3, 3);
        bobberX = constrain(bobberX + tiltX, 50, width - 50);
    }

    // 等待魚咬鉤倒數
    if (gameState === "WAITING" && millis() > biteTimer) {
        gameState = "BITING";
        biteDeadline = millis() + 2500; // 2.5 秒內必須拉竿
        statusText.innerText = "🐟 魚咬鉤了！快向上用力拉竿！";
        statusText.style.color = "#ffd166";

        // 觸發手機震動提示（支援 Android 與部分瀏覽器）
        if (navigator.vibrate) {
            navigator.vibrate([200, 100, 200]);
        }
    }

    // 咬鉤超時未拉竿，魚跑掉了
    if (gameState === "BITING") {
        if (frameCount % 8 === 0) {
            ripples.push({ x: bobberX, y: bobberY, radius: 5, alpha: 200 });
        }
        if (millis() > biteDeadline) {
            gameState = "IDLE";
            statusText.innerText = "💨 哎呀，魚跑掉了！再甩一次竿吧";
            statusText.style.color = "#ff6b6b";
        }
    }
}

function drawFishingRodAndBobber() {
    if (gameState === "IDLE" || gameState === "CAUGHT") return;

    // 計算浮標上下浮動
    let floatOffset = sin(frameCount * 0.08) * 4;
    if (gameState === "BITING") {
        floatOffset = sin(frameCount * 0.5) * 12 + 15; // 咬鉤時劇烈下沉抖動
    }
    let currentY = bobberY + floatOffset;

    // 畫釣魚線（從螢幕底部中央連到浮標）
    stroke(255, 255, 255, 180);
    strokeWeight(1.5);
    line(width / 2, height, bobberX, currentY - 12);

    // 畫紅白浮標
    noStroke();
    fill(230, 57, 70); // 上半紅色
    arc(bobberX, currentY, 24, 24, PI, 0);
    fill(241, 250, 238); // 下半白色
    arc(bobberX, currentY, 24, 24, 0, PI);
}

// 核心互動：透過搖晃/揮動手機觸發「拋竿」與「拉竿」
function deviceShaken() {
    if (!permissionGranted) return;

    if (gameState === "IDLE" || gameState === "CAUGHT") {
        // 動作 1：甩竿入水
        catchResult.classList.add("hidden");
        gameState = "WAITING";
        bobberX = width / 2 + random(-60, 60);
        bobberY = height * random(0.45, 0.65);
        ripples.push({ x: bobberX, y: bobberY, radius: 10, alpha: 255 });

        // 隨機 2 ~ 5 秒後魚會上鉤
        biteTimer = millis() + random(2000, 5000);
        statusText.innerText = "浮標已入水，左右傾斜微調，靜待魚上鉤...";
        statusText.style.color = "#ffffff";

    } else if (gameState === "BITING") {
        // 動作 2：成功拉竿起魚
        gameState = "CAUGHT";
        catchCount++;
        scoreText.innerText = `漁獲：${catchCount} 條`;

        let caught = random(FISH_TYPES);
        catchResult.innerHTML = `🎉 釣到了！<br><span style="color:${caught.color}; font-size:24px;">${caught.name}</span><br><small>體長：${caught.size}</small>`;
        catchResult.classList.remove("hidden");

        statusText.innerText = "再次甩動手機繼續釣魚！";
        statusText.style.color = "#a8dadc";
    }
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}