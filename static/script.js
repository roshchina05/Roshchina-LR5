// ===== БЛОК ИНИЦИАЛИЗАЦИИ ПЕРЕМЕННЫХ =====
// Словарь для хранения цветов рамок по классам объектов
var bounding_box_colors = {};

// Начальное значение порога достоверности (60%)
var user_confidence = 0.6;

// Список доступных цветов для рамок распознавания
var color_choices = [
  "#C7FC00", "#FF00FF", "#8622FF", "#FE0056",
  "#00FFCE", "#FF8000", "#00B7EB", "#FFFF00",
  "#0E7AFE", "#FFABAB", "#0000FF", "#CCCCCC",
];

// Флаг первичной инициализации canvas
var canvas_painted = false;

// Получение элемента canvas из HTML по идентификатору
var canvas = document.getElementById("video_canvas");

// Создание 2D-контекста для рисования рамок на canvas
var ctx = canvas.getContext("2d");

// Создание экземпляра движка инференса Roboflow
const inferEngine = new inferencejs.InferenceEngine();

// Идентификатор воркера модели (присваивается после запуска)
var modelWorkerId = null;


// ===== БЛОК ПОКАДРОВОГО ИНФЕРЕНСА =====
function detectFrame() {
  // Если воркер не инициализирован — ожидаем следующего кадра
  if (!modelWorkerId) return requestAnimationFrame(detectFrame);

  // Передача текущего кадра видео в модель для распознавания
  // CVImage преобразует кадр видео в формат принимаемый моделью
  inferEngine.infer(modelWorkerId, new inferencejs.CVImage(video))
    .then(function(predictions) {

    // ===== БЛОК ПЕРВИЧНОЙ НАСТРОЙКИ CANVAS =====
    if (!canvas_painted) {
      var video_start = document.getElementById("video1");

      // Позиционирование canvas поверх видеоэлемента
      canvas.top = video_start.top;
      canvas.left = video_start.left;
      canvas.style.top = video_start.top + "px";
      canvas.style.left = video_start.left + "px";
      canvas.style.position = "absolute";
      video_start.style.display = "block";
      canvas.style.display = "absolute";
      canvas_painted = true;

      // Скрытие индикатора загрузки после инициализации
      var loading = document.getElementById("loading");
      loading.style.display = "none";
    }

    // Запрос следующего кадра для непрерывного цикла распознавания
    requestAnimationFrame(detectFrame);

    // Очистка canvas перед отрисовкой нового кадра
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Вызов функции отрисовки рамок если видеопоток активен
    if (video) {
      drawBoundingBoxes(predictions, ctx);
    }
  });
}


// ===== БЛОК ОТРИСОВКИ РАМОК РАСПОЗНАВАНИЯ =====
function drawBoundingBoxes(predictions, ctx) {
  for (var i = 0; i < predictions.length; i++) {
    var confidence = predictions[i].confidence;

    // Вывод текущего порога в консоль для отладки
    console.log(user_confidence);

    // Пропуск предсказаний ниже установленного порога достоверности
    if (confidence < user_confidence) {
      continue;
    }

    // ===== БЛОК НАЗНАЧЕНИЯ ЦВЕТА РАМКИ =====
    if (predictions[i].class in bounding_box_colors) {
      // Использование ранее назначенного цвета для данного класса
      ctx.strokeStyle = bounding_box_colors[predictions[i].class];
    } else {
      // Выбор случайного цвета из доступного набора
      var color = color_choices[Math.floor(Math.random() * color_choices.length)];
      ctx.strokeStyle = color;
      // Удаление использованного цвета из набора доступных
      color_choices.splice(color_choices.indexOf(color), 1);
      bounding_box_colors[predictions[i].class] = color;
    }

    // ===== БЛОК ВЫЧИСЛЕНИЯ КООРДИНАТ РАМКИ =====
    var prediction = predictions[i];
    // Вычисление координат верхнего левого угла рамки из центра bbox
    var x = prediction.bbox.x - prediction.bbox.width / 2;
    var y = prediction.bbox.y - prediction.bbox.height / 2;
    var width = prediction.bbox.width;
    var height = prediction.bbox.height;

    // ===== БЛОК ОТРИСОВКИ РАМКИ И ПОДПИСИ =====
    // Создание прямоугольного пути по координатам объекта
    ctx.rect(x, y, width, height);

    // Прозрачная заливка внутри рамки
    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fill();

    // Отрисовка цветной рамки вокруг объекта толщиной 4px
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = "4";
    ctx.strokeRect(x, y, width, height);

    // Отображение названия класса и процента уверенности над рамкой
    ctx.font = "25px Arial";
    ctx.fillText(
      prediction.class + " " + Math.round(confidence * 100) + "%",
      x, y - 10
    );
  }
}


// ===== БЛОК ИНИЦИАЛИЗАЦИИ КАМЕРЫ =====
function webcamInference() {
  // Отображение индикатора загрузки
  var loading = document.getElementById("loading");
  loading.style.display = "block";

  // Запрос разрешения на доступ к камере устройства
  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    .then(function(stream) {

      // Создание элемента video и привязка медиапотока
      video = document.createElement("video");
      video.srcObject = stream;
      video.id = "video1";
      video.style.display = "none";

      // Атрибут для корректного воспроизведения на мобильных устройствах
      video.setAttribute("playsinline", "");
      document.getElementById("video_canvas").after(video);

      // Запуск воспроизведения после загрузки метаданных потока
      video.onloadedmetadata = function() {
        video.play();
      };

      // ===== БЛОК НАСТРОЙКИ РАЗМЕРОВ ВИДЕО И CANVAS =====
      video.onplay = function() {
        height = video.videoHeight;
        width = video.videoWidth;

        // Установка фиксированных размеров видео и canvas (640x480)
        video.width = width;
        video.height = height;
        video.style.width = 640 + "px";
        video.style.height = 480 + "px";
        canvas.style.width = 640 + "px";
        canvas.style.height = 480 + "px";
        canvas.width = width;
        canvas.height = height;

        // Отображение canvas после настройки размеров
        document.getElementById("video_canvas").style.display = "block";
      };

      // Установка масштаба координатной системы canvas
      ctx.scale(1, 1);

      // ===== БЛОК ЗАГРУЗКИ МОДЕЛИ И ЗАПУСКА ВОРКЕРА =====
      // Загрузка модели по имени, версии и ключу авторизации
      inferEngine.startWorker(
        MODEL_NAME, MODEL_VERSION, publishable_key,
        [{ scoreThreshold: CONFIDENCE_THRESHOLD }]
      ).then((id) => {
        // Сохранение идентификатора воркера
        modelWorkerId = id;
        // Запуск цикла покадрового распознавания
        detectFrame();
      });
    })
    .catch(function(err) {
      // Вывод ошибки в консоль при отказе в доступе к камере
      console.log(err);
    });
}


// ===== БЛОК УПРАВЛЕНИЯ ПОРОГОМ ДОСТОВЕРНОСТИ =====
function changeConfidence() {
  // Пересчёт значения слайдера из диапазона 1-100 в 0-1
  user_confidence = document.getElementById("confidence").value / 100;
}

// Подписка на событие изменения положения слайдера
document.getElementById("confidence").addEventListener("input", changeConfidence);

// Запуск основной функции приложения
webcamInference();