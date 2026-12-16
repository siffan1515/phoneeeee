let permissionGranted = false; // 記錄是否已取得權限
let ballX, ballY;              // 球的位置
let ballColor;                 // 球的顏色

// 記錄 HTML 裡的按鈕與提示文字
let startBtn;
let permissionPrompt;
let hintText;

function setup() {
    let canvas = createCanvas(windowWidth, windowHeight);

    // 一開始把球放在畫布正中央，設定初始顏色
    ballX = width / 2;
    ballY = height / 2;
    ballColor = color(255, 180, 0);

    // 抓取 HTML 裡的按鈕與文字元件
    startBtn = document.getElementById("start-btn");
    permissionPrompt = document.getElementById("permission-prompt");
    hintText = document.getElementById("hint-text");

    // 當按鈕被點擊時，執行 requestAccess 函式
    startBtn.addEventListener("click", requestAccess);
}

// 處理 iOS Safari 權限詢問與 Android 直接放行的函式
function requestAccess() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        // 如果是 iPhone Safari，跳出系統權限詢問視窗
        DeviceOrientationEvent.requestPermission()
            .then(function (response) {
                if (response == "granted") {
                    permissionGranted = true;

                    // 透過 CSS 的 hidden 類別，隱藏按鈕與提示，顯示操作說明
                    startBtn.classList.add("hidden");
                    permissionPrompt.classList.add("hidden");
                    hintText.classList.remove("hidden");
                }
            })
            .catch(console.error);
    } else {
        // 如果是 Android Chrome，直接開啟
        permissionGranted = true;

        // 透過 CSS 的 hidden 類別，隱藏按鈕與提示，顯示操作說明
        startBtn.classList.add("hidden");
        permissionPrompt.classList.add("hidden");
        hintText.classList.remove("hidden");
    }
}

function draw() {
    background(30, 30, 40, 10); // 加上一點半透明背景，讓球移動時有殘影

    // 如果還沒允許感測器，就先不畫球
    if (permissionGranted == false) {
        return;
    }

    // 1. 讀取左右傾斜 (rotationY) 與前後傾斜 (rotationX)，轉換成移動速度
    let speedX = map(rotationY, -45, 45, -200, 200);
    let speedY = map(rotationX, -45, 45, -200, 200);

    // 2. 讓球跟著傾斜方向滾動，並用 constrain() 限制球不要跑出螢幕外
    ballX = constrain(ballX + speedX, 30, width - 30);
    ballY = constrain(ballY + speedY, 30, height - 30);

    // 3. 畫出滾動球
    noStroke();
    fill(ballColor);
    circle(ballX, ballY, 60);
}

// 當手機被「用力搖晃」時自動觸發（p5.js 內建函式）
function deviceShaken() {
    if (permissionGranted == true) {
        // 隨機換顏色
        ballColor = color(random(100, 255), random(100, 255), random(100, 255));
    }
}

// 自動調整視窗大小
function windowResized() {
    resizeCanvas(windowWidth, windowHeight);
}