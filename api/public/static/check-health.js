async function checkHealth() {
  try {
    const response = await fetch("/health");
    const data = await response.json();

    document.getElementById("port").textContent = data.port;
    document.getElementById("environment").textContent = data.environment;
    document.getElementById("node").textContent = data.node;
    document.getElementById("uptime").textContent = formatUptime(data.uptime);

    const serverStatus = document.getElementById("serverStatus");
    const database = document.getElementById("database");

    serverStatus.innerHTML =
      '<span class="dot"></span>Servidor funcionando correctamente';

    if (data.database === "connected") {
      database.innerHTML =
        'Base de datos:<br><strong>Conectada</strong><br><small>Respuesta: ' +
        data.databaseResponseTime +
        " ms</small>";
    } else {
      database.innerHTML =
        'Base de datos:<br><strong style="color:#b91c1c">Sin conexi\u00f3n</strong>';
    }
  } catch (error) {
    document.getElementById("serverStatus").innerHTML =
      '<span class="dot" style="background:#ef4444"></span>No se pudo comprobar el servidor';
    document.getElementById("database").textContent =
      "\u2757 No se pudo obtener el estado de la base de datos";
  }
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  seconds %= 86400;
  const hours = Math.floor(seconds / 3600);
  seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  seconds = Math.floor(seconds % 60);
  return days + "d " + hours + "h " + minutes + "m " + seconds + "s";
}

checkHealth();
