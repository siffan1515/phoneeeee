let permissionGranted = false;

// 遊戲狀態：'IDLE'(待機準備甩竿) | 'WAITING'(等待魚上鉤) | 'BITING'(魚咬鉤中) | 'CAUGHT'(展示漁獲)
let gameState = "IDLE";
let catchCount = 0;

// 浮標與魚群視覺變數
let bobberX, bobberY;
let biteTimer = 0;
let biteDeadline = 0;
let lastActionTime = 0; // 防止拉竿餘震直接觸發下一次拋竿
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

    // 設定搖晃觸發門檻
    setShakeThreshold(25);

    bobberX = width / 2;
    bobberY = height * 0.5;

    // 初始化全畫面游動的魚影
    for (let i = 0; i < 10; i++) {
        fishes.push({
            x: random(width),
            y: random(height * 0.1, height * 0.85),
            speed: random(0.6, 2.0) * (random() > 0.5 ? 1 : -1),
            size: random(25, 55)
        });
    }
}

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
    drawFullOceanBackground();

    if (!permissionGranted) return;

    updateAndDrawFishes();
    updateAndDrawRipples();
    updateGameLogic();
    drawFishingRodAndBobber();
}

// 滿版水域背景與動態水波紋
function drawFullOceanBackground() {
    background(14, 52, 96);

    // 畫出分布整個畫面的水面波光
    stroke(168, 218, 220, 45);
    strokeWeight(2);
    for (let y = 50; y < height; y += 65) {
        let offset = sin(frameCount * 0.025 + y * 0.05) * 25;
        line(width * 0.08 + offset, y, width * 0.38 + offset, y);
        line(width * 0.58 - offset, y + 30, width * 0.92 - offset, y + 30);
    }
}

// 水底游動的魚影
function updateAndDrawFishes() {
    noStroke();
    fill(7, 29, 54, 130);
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

// 水面擴散漣漪
function updateAndDrawRipples() {
    noFill();
    for (let i = ripples.length - 1; i >= 0; i--) {
        let r = ripples[i];
        stroke(255, 255, 255, r.alpha);
        strokeWeight(2);
        ellipse(r.x, r.y, r.radius * 2, r.radius * 0.8);
        r.radius += 2.0;
        r.alpha -= 3.5;
        if (r.alpha <= 0) ripples.splice(i, 1);
    }
}

function updateGameLogic() {
    // 允許玩家左右傾斜手機微調浮標位置
    if (gameState === "WAITING" || gameState === "BITING") {
        let tiltX = map(constrain(rotationY, -30, 30), -30, 30, -3.5, 3.5);
        bobberX = constrain(bobberX + tiltX, 40, width - 40);
    }

    // 等待魚咬鉤倒數
    if (gameState === "WAITING" && millis() > biteTimer) {
        gameState = "BITING";
        biteDeadline = millis() + 2500; // 2.5 秒內必須拉竿
        statusText.innerText = "🐟 魚咬鉤了！快向上用力拉竿！";
        statusText.style.color = "#ffd166";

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
            lastActionTime = millis();
            statusText.innerText = "💨 魚跑掉了！請再次適度揮動手機「甩竿」";
            statusText.style.color = "#ff6b6b";
        }
    }
}

function drawFishingRodAndBobber() {
    // 只有在「等待上鉤」與「咬鉤中」才顯示浮標，收竿後浮標收回
    if (gameState === "IDLE" || gameState === "CAUGHT") return;

    let floatOffset = sin(frameCount * 0.08) * 4;
    if (gameState === "BITING") {
        floatOffset = sin(frameCount * 0.5) * 12 + 15; // 咬鉤時劇烈下沉抖動
    }
    let currentY = bobberY + floatOffset;

    // 釣魚線
    stroke(255, 255, 255, 190);
    strokeWeight(1.5);
    line(width / 2, height, bobberX, currentY - 12);

    // 紅白浮標
    noStroke();
    fill(230, 57, 70);
    arc(bobberX, currentY, 24, 24, PI, 0);
    fill(241, 250, 238);
    arc(bobberX, currentY, 24, 24, 0, PI);
}

// 核心互動：甩竿與拉竿
function deviceShaken() {
    if (!permissionGranted) return;

    // 0.8 秒冷卻時間，避免拉竿收魚時的餘震直接觸發下一次拋竿
    if (millis() - lastActionTime < 800) return;

    // 計算當前揮動手機的瞬時總力道（加速度變化量）
    let shakeForce = abs(accelerationX - pAccelerationX) +
        abs(accelerationY - pAccelerationY) +
        abs(accelerationZ - pAccelerationZ);

    if (gameState === "IDLE" || gameState === "CAUGHT") {
        lastActionTime = millis();
        catchResult.classList.add("hidden");

        // 判斷是否丟太大力（力道超過 65 判定為過猛失敗，可依手感微調此數值）
        if (shakeForce > 65) {
            gameState = "IDLE";
            statusText.innerText = "💥 丟太大力，釣線斷掉啦！請輕一點重新甩竿";
            statusText.style.color = "#ff6b6b";
            if (navigator.vibrate) {
                navigator.vibrate(400); // 長震動提示失敗
            }
            return;
        }

        // 力道適中：成功甩竿入水
        gameState = "WAITING";
        bobberX = width / 2 + random(-width * 0.25, width * 0.25);
        bobberY = height * random(0.22, 0.72);
        ripples.push({ x: bobberX, y: bobberY, radius: 10, alpha: 255 });

        // 拉長等待時間：隨機 5 ~ 12 秒後魚才会上鉤
        biteTimer = millis() + random(5000, 12000);
        statusText.innerText = "浮標已入水，左右傾斜微調，耐心等待魚上鉤...";
        statusText.style.color = "#ffffff";

    } else if (gameState === "BITING") {
        // 成功拉竿起魚（收竿）
        lastActionTime = millis();
        gameState = "CAUGHT";
        catchCount++;
        scoreText.innerText = `漁獲：${catchCount} 條`;

        let caught = random(FISH_TYPES);
        catchResult.innerHTML = `🎉 釣到了！<br><span style="color:${caught.color}; font-size:24px;">${caught.name}</span><br><small>體長：${caught.size}</small>`;
        catchResult.classList.remove("hidden");

        statusText.innerText = "收竿完成！請再次甩動手機拋竿";
        statusText.style.color = "#a8dadc";
    }
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}