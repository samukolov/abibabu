/* ==========================================================================
   ABIBABU World — Bilingual Dictionary (UK / EN)
   ========================================================================== */

window.ABIBABU_WORLD = window.ABIBABU_WORLD || {};

window.ABIBABU_WORLD.I18N = {
  uk: {
    meta: {
      title: "ABIBABU World — Інтерактивне R&D місто-портфоліо",
      description:
        "Інтерактивний 2D RPG світ-портфоліо R&D команди ABIBABU. Досліджуйте місто, заходьте в будівлі проєктів (СТО, EMS, Blockchain, Пошта, Контакти) та спілкуйтеся з Sam, Dek і Nik.",
    },
    a11y: {
      worldLabel: "Інтерактивна карта світу ABIBABU",
      canvasLabel:
        "Ігрова карта міста ABIBABU. Використовуйте стрілки для пересування та Enter для входу в будівлі.",
      quickNav: "Швидкий перехід до будівель",
      controlsHint: "Підказка керування",
      minimap: "Мінікарта міста — натисніть, щоб відкрити карту регіону",
      touchControls: "Сенсорне керування",
      langSwitched: "Мову перемкнено на українську",
      soundOn: "Ретро-звуки увімкнено",
      soundOff: "Ретро-звуки вимкнено",
    },
    controls: {
      langGroup: "Вибір мови",
      soundToggle: "Увімкнути або вимкнути ретро-звуки",
      helpToggle: "Керування та легенда",
    },
    hud: {
      moveTo: "Перейти до:",
      moveToPlaceholder: "Оберіть локацію…",
      move: "рух",
      interact: "увійти / розмова",
      click: "Клік по будівлі або NPC",
      enterPrompt: "SPACE · Увійти",
      talkPrompt: "SPACE · Поговорити",
    },
    zones: {
      square: "Центральна площа",
      sto: "Північно-західний квартал · СТО",
      ems: "Північний сектор · EMS",
      blockchain: "Східний квартал · Blockchain",
      postal: "Південно-західний сектор · Пошта",
      workshop: "Південний центр · Майстерня Hardware",
      contact: "Південно-східна площа · Контакти",
    },
    dialogue: {
      close: "Закрити [Esc]",
      next: "Далі",
      finish: "Готово",
    },
    modal: {
      exit: "Вийти",
      stackHeading: "Технології та екосистеми",
      resultsHeading: "Результати впровадження",
      walkToDoor: "Перейти до входу на карті",
    },
    contact: {
      emailLabel: "Пряма пошта R&D",
      hubsLabel: "Міжнародна команда",
      hubsValue: "Південна Корея · Україна · Чехія · Італія · США",
      formHeading: "Надіслати запит команді",
      nameLabel: "Ваше ім'я",
      userEmailLabel: "Ваш Email",
      msgLabel: "Повідомлення",
      sendBtn: "Відкрити лист →",
      copyBtn: "Скопіювати контакти",
      invalid: "Будь ласка, вкажіть ім'я, коректний email та повідомлення.",
      sent: "Поштовий клієнт відкрито з готовим текстом запиту.",
      copied: "Контактну інформацію ABIBABU скопійовано у буфер.",
      copyError: "Не вдалося скопіювати автоматично.",
    },
    help: {
      title: "Як досліджувати ABIBABU Town",
      k1Title: "Стрілки / WASD:",
      k1Desc: "Керуйте персонажем та прогулюйтесь містом.",
      k2Title: "Вхід у будівлі:",
      k2Desc:
        "Підійдіть до дверей будівлі (або просто клікніть мишкою по будь-якій будівлі), щоб відкрити опис проєкту.",
      k3Title: "Клік по карті:",
      k3Desc:
        "Клікніть у будь-яку вільну точку дороги чи парку — персонаж сам прокладе маршрут і дійде туди.",
      k4Title: "Жителі міста (Sam, Dek, Nik):",
      k4Desc: "Підійдіть і натисніть Space/Enter або клікніть по NPC, щоб поспілкуватись.",
      credit: "Авторський 32-bit HD піксель-арт світ ABIBABU Town.",
    },
    region: {
      tag: "КАРТА РЕГІОНУ",
      title: "Околиці ABIBABU Town",
      canvasLabel: "Карта регіону з горами, лісами, водоймами, пшеничними полями та містом ABIBABU в центрі",
      returnBtn: "Повернутися в місто",
      youAreHere: "Ви тут",
      compassN: "Пн",
      legend: {
        town: "Місто ABIBABU",
        wheat: "Пшеничні поля",
        mountains: "Гори",
        forests: "Ліси",
        water: "Водойми",
      },
      labels: {
        town: "ABIBABU",
        mountains: "Північний хребет",
        eastPeaks: "Східні скелі",
        northForest: "Смарагдовий ліс",
        westWoods: "Західний гай",
        wheatFields: "Золоті лани",
        river: "Синій потік",
        lake: "Дзеркальне озеро",
      },
    },
    buildings: {
      sto: {
        short: "СТО",
        nav: "Автомобільні сервіси",
        sign: "СТО · AUTO",
        tag: "AUTOMOTIVE ERP",
        sector: "NW SECTOR · (6, 8)",
        emblem: "🔧",
        title: "СТО — Автоматизація авторозборки",
        subtitle: "Повний цикл: від прибуття авто до продажів на маркетплейсах",
        description:
          "Комплексна платформа для автоматизації підприємств авторозборки та СТО. Система контролює кожен етап життєвого циклу автомобіля-донора: прийом на майданчик, VIN-декодування, дефектовку, маркування кожної деталі штрихкодом на складі та автоматичну публікацію запчастин на десятках торгових майданчиків із синхронізацією залишків у реальному часі.",
        highlights: [
          {
            title: "Прийом та VIN-розбір",
            text: "Автоматичне розпізнавання комплектації за VIN, формування переліку вузлів, фотофіксація стану та оцінка рентабельності донора.",
          },
          {
            title: "Складське маркування",
            text: "Друк QR/штрихкодів, адресне зберігання на стелажах, мобільний застосунок для механіків і комірників.",
          },
          {
            title: "Мультиплатформні продажі",
            text: "Автоматичний лістинг на eBay Motors, Allegro, OLX, власному сайті та B2B-порталах із миттєвим зняттям проданих позицій.",
          },
        ],
        stack: [
          "VIN Decoder API",
          "Barcode / QR WMS",
          "eBay & Allegro Sync",
          "Node.js / TypeScript",
          "PostgreSQL",
          "Mobile Scanner App",
        ],
        metrics: [
          { label: "Прискорення розборки", value: "3.4×" },
          { label: "Точність залишків", value: "99.7%" },
          { label: "Каналів продажу", value: "8+" },
        ],
      },
      ems: {
        short: "EMS",
        nav: "Системи енергоменеджменту",
        sign: "EMS · ENERGY",
        tag: "SMART CITY · IOT",
        sector: "NORTH SECTOR · (17, 8)",
        emblem: "⚡",
        title: "EMS — Муніципальний енергоменеджмент",
        subtitle: "Інтелектуальний моніторинг та оптимізація енергії для громадських будівель",
        description:
          "Система енергоменеджменту (Energy Management System) для муніципальних споруд: шкіл, лікарень, адміністративних будівель та спортивних комплексів. Платформа збирає телеметрію в реальному часі з лічильників електроенергії, тепла, води й газу, автоматично виявляє витоки та аномальне споживання і формує прогнози навантажень.",
        highlights: [
          {
            title: "IoT-телеметрія 24/7",
            text: "Опитування лічильників по Modbus, M-Bus, LoRaWAN та NB-IoT з візуалізацією графіків споживання по кожному об'єкту.",
          },
          {
            title: "Виявлення аномалій",
            text: "ML-алгоритми миттєво сповіщають про нічні перевитрати, прориви теплотрас або некоректну роботу котелень.",
          },
          {
            title: "Бюджетна аналітика",
            text: "Автоматична генерація звітів для міської ради, розрахунок CO₂-сліду та оцінка окупності термомодернізації.",
          },
        ],
        stack: [
          "Modbus / LoRaWAN",
          "TimescaleDB",
          "MQTT Telemetry",
          "Python ML Forecasting",
          "GIS Building Maps",
          "ISO 50001 Reports",
        ],
        metrics: [
          { label: "Економія ресурсів", value: "-24%" },
          { label: "Підключених споруд", value: "180+" },
          { label: "Реакція на аварії", value: "< 2 хв" },
        ],
      },
      blockchain: {
        short: "Blockchain",
        nav: "Blockchain",
        sign: "BLOCKCHAIN",
        tag: "WEB3 · MULTICHAIN",
        sector: "NE SECTOR · (27, 8)",
        emblem: "⛓️",
        title: "Blockchain — Смарт-контракти, DeFi та NFT",
        subtitle: "Cosmos · Ethereum · Solana · XRP · Sui",
        description:
          "Повний цикл Web3 R&D та продакшн-інженерії у ключових блокчейн-екосистемах. Ми проєктуємо та аудитуємо безпечні смарт-контракти, DeFi-протоколи, NFT-маркетплейси, кастомні модулі блокчейнів, індексатори подій та кросчейн-мости з фокусом на криптографічну надійність і мінімізацію витрат на газ.",
        highlights: [
          {
            title: "DeFi та Смарт-контракти",
            text: "AMM DEX, стейкінг, лендинг-пули, вестинг, DAO-управління та формальна верифікація критичної логіки.",
          },
          {
            title: "Мультичейн-архітектура",
            text: "Нативна розробка на Solidity (Ethereum/EVM), Rust/Anchor (Solana), CosmWasm & Cosmos SDK, Move (Sui) та XRPL Hooks/AMM.",
          },
          {
            title: "NFT & Інфраструктура",
            text: "Динамічні NFT-колекції, швидкі індексатори, ноди валідаторів, IBC-релеєри та інтеграції з апаратними гаманцями.",
          },
        ],
        stack: [
          "Cosmos / IBC",
          "Ethereum / Solidity",
          "Solana / Rust",
          "XRP Ledger",
          "Sui / Move",
          "DeFi Protocols",
          "NFT Standards",
          "Security Audits",
        ],
        metrics: [
          { label: "Мереж у продакшені", value: "5+" },
          { label: "Аудитованих контрактів", value: "60+" },
          { label: "Uptime інфраструктури", value: "99.98%" },
        ],
      },
      postal: {
        short: "Пошта",
        nav: "Поштові сервіси",
        sign: "ПОШТА · POST",
        tag: "LOGISTICS & WMS",
        sector: "SW SECTOR · (6, 20)",
        emblem: "📦",
        title: "Пошта — Система поштового агента та складів",
        subtitle: "Автоматизація сортувальних хабів, WMS та повний трекінг посилок",
        description:
          "Високонавантажена логістична платформа для поштового агента, що об'єднує автоматизацію приймально-сортувальних складів, митне оформлення, тарифікацію та трекінг відправлень у реальному часі. Система усуває ручну паперову роботу та прискорює обробку тисяч посилок за годину.",
        highlights: [
          {
            title: "Автоматизація складів",
            text: "Конвеєрне сканування, автоматичне зважування/обмір габаритів, консолідація відправлень і миттєвий друк етикеток.",
          },
          {
            title: "Кабінет поштового агента",
            text: "Управління тарифами, інтеграція з міжнародними перевізниками, автоматичні декларації та обробка повернень.",
          },
          {
            title: "Live-трекінг та API",
            text: "Прозорий статус кожної посилки для клієнтів, сповіщення про етапи доставки та відкрите API для e-commerce партнерів.",
          },
        ],
        stack: [
          "Warehouse WMS",
          "Barcode & Weigh Scale IoT",
          "Carrier API Hub",
          "Customs Automation",
          "Event-Driven Queue",
          "Real-Time Tracking",
        ],
        metrics: [
          { label: "Швидкість сортування", value: "+210%" },
          { label: "Помилки комплектації", value: "< 0.1%" },
          { label: "Посилок на добу", value: "45K+" },
        ],
      },
      workshop: {
        short: "Майстерня",
        nav: "Майстерня Hardware",
        sign: "МАЙСТЕРНЯ · HW",
        tag: "HARDWARE & R&D LAB",
        sector: "SOUTH CENTER · (17, 20)",
        emblem: "⚙️",
        title: "Майстерня — Пристрої, Hardware та Апаратура",
        subtitle: "Від схемотехніки й PCB до промислових корпусів та серійної апаратури",
        description:
          "Серце нашого інженерного R&D: тут ми проєктуємо власні електронні пристрої, спеціалізовану вимірювальну апаратуру, промислові контролери, IoT-сенсори та прецизійну механіку. Поєднуємо схемотехніку, вбудоване ПЗ (firmware) та індустріальний дизайн у стилі Баухаус, доводячи кожен пристрій від першого макета до серійного виробництва.",
        highlights: [
          {
            title: "Електроніка та PCB",
            text: "Проєктування багатошарових друкованих плат, силової електроніки, низькошумних аналогових трактів та RF/BLE/LoRa модулів.",
          },
          {
            title: "Embedded & Firmware",
            text: "Системи реального часу (RTOS), драйвери сенсорів, польове керування приводами (FOC) та захищені OTA-оновлення на STM32, ESP32 і FPGA.",
          },
          {
            title: "Корпуси, CNC та DFM",
            text: "Індустріальний дизайн у традиції Баухаус, 3D-прототипування (SLS/SLA), 5-осьова CNC-обробка металу й підготовка до лиття та сертифікації CE/FCC.",
          },
        ],
        stack: [
          "PCB · KiCad / Altium",
          "STM32 / ESP32 / FPGA",
          "Embedded C / C++ / Rust",
          "IoT & RF Telemetry",
          "CAD / 5-Axis CNC",
          "SLS 3D Prototyping",
          "CE / FCC Compliance",
        ],
        metrics: [
          { label: "Створених пристроїв", value: "40+" },
          { label: "Точність механіки", value: "±0.01 мм" },
          { label: "Готовність до серії", value: "TRL 9" },
        ],
      },
      contact: {
        short: "Контакти",
        nav: "Контакт-центр",
        sign: "КОНТАКТИ",
        tag: "HQ & CONTACTS",
        sector: "SE SECTOR · (27, 20)",
        emblem: "📡",
        title: "Центр зв'язку ABIBABU R&D",
        subtitle: "Зв'яжіться з нашою міжнародною командою інженерів та докторів наук",
        description:
          "Маєте складну інженерну задачу, ідею продукту чи потребу в R&D-партнері? Наші спеціалісти працюють у Південній Кореї, Україні, Чехії, Італії та США — відкриті до нових проєктів будь-якої складності.",
        highlights: [],
        stack: [],
        metrics: [],
        isContact: true,
      },
    },
    npcs: {
      sam: {
        name: "Sam",
        role: "Systems & Automotive Lead",
        lines: [
          "Привіт! Я Sam. Ласкаво просимо до нашого інтерактивного міста-портфоліо!",
          "Кожна будівля тут — реальна система, яку ми спроєктували. Зайди в СТО на північному заході — ми там автоматизували весь шлях авторозборки аж до продажів на маркетплейсах!",
          "А ще поруч стоїть муніципальний центр EMS. Можеш просто зайти у двері або клікнути мишкою по будь-якій будівлі!",
        ],
      },
      dek: {
        name: "Dek",
        role: "Web3 & Protocol Architect",
        lines: [
          "Йо, я Dek! Щойно вийшов із Blockchain-лабораторії на північному сході.",
          "Ми будуємо смарт-контракти, DeFi та NFT на Cosmos, Ethereum, Solana, XRP і Sui. Ніякого зайвого хайпу — тільки чиста криптографія та продакшн-код.",
          "Зазирни у будівлю BLOCKCHAIN поруч, там розписано весь наш мультичейн-стек!",
        ],
      },
      nik: {
        name: "Nik",
        role: "Hardware & Logistics Lead",
        lines: [
          "Вітаю! Я Nik — щойно вийшов із нашої Майстерні просто за спиною!",
          "Зайди у МАЙСТЕРНЮ в центрі південного кварталу — там зібрані наші розробки пристроїв, електроніки, PCB та промислової апаратури.",
          "Ліворуч розташована ПОШТА з автоматизацією складів, а праворуч — КОНТАКТИ, де можна напряму зв'язатися з нашою командою!",
        ],
      },
    },
  },

  en: {
    meta: {
      title: "ABIBABU World — Interactive R&D Portfolio Town",
      description:
        "Interactive 2D Pokémon-style portfolio world of ABIBABU R&D. Walk around town, enter project buildings (Auto Dismantling, EMS, Blockchain, Postal Logistics, Contacts), and chat with Sam, Dek, and Nik.",
    },
    a11y: {
      worldLabel: "Interactive ABIBABU World Map",
      canvasLabel:
        "ABIBABU interactive town map. Use arrow keys to move and Enter to enter buildings.",
      quickNav: "Quick jump to buildings",
      controlsHint: "Controls hint",
      minimap: "Town minimap — click to open regional map",
      touchControls: "Touch controls",
      langSwitched: "Language switched to English",
      soundOn: "Retro sound effects enabled",
      soundOff: "Retro sound effects muted",
    },
    controls: {
      langGroup: "Language switcher",
      soundToggle: "Toggle retro sound effects",
      helpToggle: "Controls and world guide",
    },
    hud: {
      moveTo: "Move to:",
      moveToPlaceholder: "Choose destination…",
      move: "move",
      interact: "enter / talk",
      click: "Click any building or NPC",
      enterPrompt: "SPACE · Enter",
      talkPrompt: "SPACE · Talk",
    },
    zones: {
      square: "Central Square",
      sto: "Northwest District · Auto Hub",
      ems: "North Sector · EMS HQ",
      blockchain: "East District · Blockchain Lab",
      postal: "Southwest Sector · Postal Hub",
      workshop: "South Center · Hardware Workshop",
      contact: "Southeast Plaza · Contact Center",
    },
    dialogue: {
      close: "Close [Esc]",
      next: "Next",
      finish: "Done",
    },
    modal: {
      exit: "Exit",
      stackHeading: "Technologies & Ecosystems",
      resultsHeading: "Measured Outcomes",
      walkToDoor: "Walk to entrance on map",
    },
    contact: {
      emailLabel: "Direct R&D Email",
      hubsLabel: "International Team",
      hubsValue: "South Korea · Ukraine · Czechia · Italy · USA",
      formHeading: "Send a message to the team",
      nameLabel: "Your Name",
      userEmailLabel: "Your Email",
      msgLabel: "Message",
      sendBtn: "Open Email →",
      copyBtn: "Copy Contacts",
      invalid: "Please provide your name, a valid email address, and a message.",
      sent: "Your email client opened with the drafted inquiry.",
      copied: "ABIBABU contact details copied to clipboard.",
      copyError: "Could not copy automatically.",
    },
    help: {
      title: "Exploring ABIBABU Town",
      k1Title: "Arrow Keys / WASD:",
      k1Desc: "Walk your character freely around town.",
      k2Title: "Enter Buildings:",
      k2Desc:
        "Step into any building entrance (or simply click any building with your mouse) to inspect the project.",
      k3Title: "Click to Walk:",
      k3Desc:
        "Click any open road or grass tile — your character automatically pathfinds straight there.",
      k4Title: "Town Residents (Sam, Dek, Nik):",
      k4Desc: "Walk up and press Space/Enter, or click an NPC directly to start a conversation.",
      credit: "Bespoke 32-bit HD pixel-art world crafted for ABIBABU Town.",
    },
    region: {
      tag: "REGION MAP",
      title: "ABIBABU Regional Overview",
      canvasLabel: "Regional map featuring mountains, forests, water bodies, golden wheat fields, and ABIBABU Town in the center",
      returnBtn: "Return to Town",
      youAreHere: "You are here",
      compassN: "N",
      legend: {
        town: "ABIBABU Town",
        wheat: "Wheat Fields",
        mountains: "Mountains",
        forests: "Forests",
        water: "Water Bodies",
      },
      labels: {
        town: "ABIBABU",
        mountains: "Northern Ridge",
        eastPeaks: "Eastern Crags",
        northForest: "Emerald Forest",
        westWoods: "Western Woods",
        wheatFields: "Golden Wheat Fields",
        river: "Azure River",
        lake: "Mirror Lake",
      },
    },
    buildings: {
      sto: {
        short: "Auto / STO",
        nav: "Automotive Services",
        sign: "AUTO · STO",
        tag: "AUTOMOTIVE ERP",
        sector: "NW SECTOR · (6, 8)",
        emblem: "🔧",
        title: "Auto Dismantling & Service Automation",
        subtitle: "End-to-end pipeline from vehicle intake to multi-platform parts sales",
        description:
          "A complete industrial automation platform built for automotive dismantling yards and service hubs. It tracks every donor vehicle from yard intake and VIN decoding through inspection, barcode warehouse shelving, and automated multi-marketplace publishing with live inventory sync.",
        highlights: [
          {
            title: "Intake & VIN Decoding",
            text: "Automatic trim and parts breakdown from VIN, photo inspection workflows, and profitability estimation per vehicle.",
          },
          {
            title: "Warehouse Barcode WMS",
            text: "Instant QR/barcode labeling, shelf-bin tracking, and mobile scanning tools for mechanics and warehouse operators.",
          },
          {
            title: "Multi-Platform Sales",
            text: "Automated publishing to eBay Motors, Allegro, OLX, B2B portals, and custom storefronts with instant sold-item delisting.",
          },
        ],
        stack: [
          "VIN Decoder API",
          "Barcode / QR WMS",
          "eBay & Allegro Sync",
          "Node.js / TypeScript",
          "PostgreSQL",
          "Mobile Scanner App",
        ],
        metrics: [
          { label: "Dismantling Throughput", value: "3.4×" },
          { label: "Inventory Accuracy", value: "99.7%" },
          { label: "Sales Channels", value: "8+" },
        ],
      },
      ems: {
        short: "EMS",
        nav: "Energy Management Systems",
        sign: "EMS · ENERGY",
        tag: "SMART CITY · IOT",
        sector: "NORTH SECTOR · (17, 8)",
        emblem: "⚡",
        title: "EMS — Municipal Energy Management",
        subtitle: "Real-time telemetry & energy optimization for public buildings",
        description:
          "An Energy Management System built for municipal infrastructure — schools, hospitals, civic offices, and public facilities. It continuously ingests electricity, district heating, gas, and water meter streams to detect anomalies, optimize loads, and cut municipal energy waste.",
        highlights: [
          {
            title: "24/7 IoT Telemetry",
            text: "Direct integration with Modbus, M-Bus, LoRaWAN, and NB-IoT meters featuring live consumption dashboards per building.",
          },
          {
            title: "Anomaly Detection",
            text: "ML alerting catches overnight consumption spikes, heating leaks, and misconfigured boiler schedules automatically.",
          },
          {
            title: "Civic Budget Analytics",
            text: "Automated city-council reporting, CO₂ footprint tracking, and retrofit ROI modeling.",
          },
        ],
        stack: [
          "Modbus / LoRaWAN",
          "TimescaleDB",
          "MQTT Telemetry",
          "Python ML Forecasting",
          "GIS Building Maps",
          "ISO 50001 Reports",
        ],
        metrics: [
          { label: "Energy Savings", value: "-24%" },
          { label: "Monitored Buildings", value: "180+" },
          { label: "Alert Latency", value: "< 2 min" },
        ],
      },
      blockchain: {
        short: "Blockchain",
        nav: "Blockchain",
        sign: "BLOCKCHAIN",
        tag: "WEB3 · MULTICHAIN",
        sector: "NE SECTOR · (27, 8)",
        emblem: "⛓️",
        title: "Blockchain — Smart Contracts, DeFi & NFT",
        subtitle: "Cosmos · Ethereum · Solana · XRP · Sui",
        description:
          "Full-lifecycle Web3 R&D and production engineering across major decentralized ecosystems. We architect audited smart contracts, DeFi protocols, NFT infrastructure, custom chain modules, high-speed indexers, and cross-chain bridges built for cryptographic security.",
        highlights: [
          {
            title: "DeFi & Smart Contracts",
            text: "AMM DEXs, staking vaults, lending protocols, vesting schedules, DAO governance, and rigorous security audits.",
          },
          {
            title: "Multichain Mastery",
            text: "Native engineering in Solidity (Ethereum/EVM), Rust/Anchor (Solana), CosmWasm & Cosmos SDK, Move (Sui), and XRPL.",
          },
          {
            title: "NFT & Core Infra",
            text: "Dynamic NFT engines, real-time event indexers, validator operations, IBC relayers, and hardware wallet flows.",
          },
        ],
        stack: [
          "Cosmos / IBC",
          "Ethereum / Solidity",
          "Solana / Rust",
          "XRP Ledger",
          "Sui / Move",
          "DeFi Protocols",
          "NFT Standards",
          "Security Audits",
        ],
        metrics: [
          { label: "Production Chains", value: "5+" },
          { label: "Audited Contracts", value: "60+" },
          { label: "Infra Uptime", value: "99.98%" },
        ],
      },
      postal: {
        short: "Postal",
        nav: "Postal Services",
        sign: "POSTAL HUB",
        tag: "LOGISTICS & WMS",
        sector: "SW SECTOR · (6, 20)",
        emblem: "📦",
        title: "Postal Agent & Warehouse Automation",
        subtitle: "Sorting-hub automation, WMS, and real-time parcel tracking",
        description:
          "A high-throughput logistics platform built for a postal operator, unifying warehouse receiving and sorting automation, customs workflows, dynamic rating, and end-to-end parcel visibility. Eliminates manual bottlenecks across thousands of daily shipments.",
        highlights: [
          {
            title: "Warehouse Automation",
            text: "Conveyor barcode scanning, automated weight/dimension capture, parcel consolidation, and instant thermal label printing.",
          },
          {
            title: "Postal Agent Portal",
            text: "Multi-carrier integrations, automated customs declarations, dynamic tariff rules, and streamlined returns handling.",
          },
          {
            title: "Live Tracking & API",
            text: "Real-time delivery milestones for recipients plus clean webhook APIs for e-commerce merchants.",
          },
        ],
        stack: [
          "Warehouse WMS",
          "Barcode & Weigh Scale IoT",
          "Carrier API Hub",
          "Customs Automation",
          "Event-Driven Queue",
          "Real-Time Tracking",
        ],
        metrics: [
          { label: "Sorting Speed", value: "+210%" },
          { label: "Fulfillment Errors", value: "< 0.1%" },
          { label: "Daily Parcels", value: "45K+" },
        ],
      },
      workshop: {
        short: "Hardware",
        nav: "Hardware Workshop",
        sign: "HARDWARE LAB",
        tag: "HARDWARE & R&D LAB",
        sector: "SOUTH CENTER · (17, 20)",
        emblem: "⚙️",
        title: "Hardware Workshop — Devices & Instrumentation",
        subtitle: "From schematics & custom PCBs to precision enclosures and mass production",
        description:
          "The core of our physical engineering R&D: we design custom electronic devices, scientific and industrial instrumentation, smart IoT controllers, and precision electromechanical systems. Combining schematic engineering, real-time firmware, and Bauhaus industrial design, we take hardware from benchtop prototypes all the way to factory production.",
        highlights: [
          {
            title: "Electronics & Custom PCBs",
            text: "Multi-layer PCB layout, power electronics, low-noise analog signal chains, and wireless RF / BLE / LoRa hardware modules.",
          },
          {
            title: "Embedded & Firmware",
            text: "Real-time operating systems (RTOS), sensor fusion, precision motor control (FOC), and secure OTA pipelines on STM32, ESP32, and FPGA.",
          },
          {
            title: "Enclosures, CNC & DFM",
            text: "Bauhaus-inspired industrial design, rapid SLS/SLA prototyping, 5-axis CNC metalwork, injection-mold DFM, and CE/FCC certification.",
          },
        ],
        stack: [
          "PCB · KiCad / Altium",
          "STM32 / ESP32 / FPGA",
          "Embedded C / C++ / Rust",
          "IoT & RF Telemetry",
          "CAD / 5-Axis CNC",
          "SLS 3D Prototyping",
          "CE / FCC Compliance",
        ],
        metrics: [
          { label: "Hardware Systems", value: "40+" },
          { label: "Machining Precision", value: "±0.01 mm" },
          { label: "Production Maturity", value: "TRL 9" },
        ],
      },
      contact: {
        short: "Contacts",
        nav: "Contact Center",
        sign: "CONTACTS",
        tag: "HQ & CONTACTS",
        sector: "SE SECTOR · (27, 20)",
        emblem: "📡",
        title: "ABIBABU R&D Contact Center",
        subtitle: "Reach our international team of PhDs and engineers",
        description:
          "Have a challenging engineering problem, product roadmap, or R&D initiative? Our specialists collaborate across South Korea, Ukraine, Czechia, Italy, and the USA — ready to build with you.",
        highlights: [],
        stack: [],
        metrics: [],
        isContact: true,
      },
    },
    npcs: {
      sam: {
        name: "Sam",
        role: "Systems & Automotive Lead",
        lines: [
          "Hey there! I'm Sam. Welcome to our interactive R&D portfolio town!",
          "Every building here represents a real system we engineered. Check out the Auto Hub (STO) to the northwest — we automated the entire vehicle dismantling pipeline all the way to marketplace sales!",
          "Just north of the square is our municipal EMS headquarters. Walk through any door or simply click a building with your mouse!",
        ],
      },
      dek: {
        name: "Dek",
        role: "Web3 & Protocol Architect",
        lines: [
          "Hey, I'm Dek! Just stepped out of the Blockchain Lab in the northeast.",
          "We engineer smart contracts, DeFi, and NFT platforms across Cosmos, Ethereum, Solana, XRP, and Sui — zero hype, pure protocol rigor.",
          "Step into the BLOCKCHAIN building nearby to inspect our full multichain stack!",
        ],
      },
      nik: {
        name: "Nik",
        role: "Hardware & Logistics Lead",
        lines: [
          "Hi! I'm Nik — just stepped out of our Hardware Workshop right behind me!",
          "Head inside the HARDWARE LAB in the south center to explore our custom electronic devices, PCBs, embedded firmware, and industrial instrumentation.",
          "To the west is our automated POSTAL HUB, and to the east is CONTACTS where you can reach our team directly!",
        ],
      },
    },
  },
};
