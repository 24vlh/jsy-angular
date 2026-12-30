import { is } from "../runner.mjs";

export const checks = {
  async "a value has its unit and its age"({ example }) {
    const metric = example("free-space");
    await metric.getByText("1,240.5").waitFor();
    await metric.getByText("5 minutes ago").waitFor();
  },
  async "zero is a value and silence is none"({ example }) {
    const ports = example("port-counters");
    const second = ports.locator("jsy-metric").nth(1);
    await second.getByText("No data").waitFor();
    await second.getByText("The port has not answered since the restart").waitFor();
    await ports.getByRole("checkbox", { name: "Port 2 reports" }).check();
    await is(
      () =>
        second
          .locator("dd")
          .first()
          .textContent()
          .then((text) => text.trim()),
      "3",
    );
    await is(() => second.getByText("The port has not answered").count(), 0);
  },
  async "the disk warns before it is full"({ example }) {
    const host = example("host-meters");
    const disk = host.getByRole("meter", { name: "Disk in use" });
    await is(() => disk.getAttribute("aria-valuetext"), "150 GB");
    await host.getByText("256 GB in total").waitFor();
    const copy = host.getByRole("button", { name: "Copy 30 GB" });
    await copy.click();
    await copy.click();
    await host.getByText("Less than a fifth is free.").waitFor();
    await is(() => disk.evaluate((node) => node.classList.contains("jsy-meter--warning")), true);
    await copy.click();
    await is(() => disk.evaluate((node) => node.classList.contains("jsy-meter--negative")), true);
    await is(() => copy.isDisabled(), true);
  },
  async "a silent gateway keeps its last reading and says why"({ example }) {
    const gateway = example("gateway-monitor");
    const refresh = gateway.getByRole("button", { name: /^Refresh/ });
    await gateway.getByText(/^12\.4 Mbit/).waitFor();
    await refresh.click();
    await gateway.getByText("The gateway did not answer.", { exact: true }).waitFor();
    await gateway.getByText(/^12\.4 Mbit/).waitFor();
    await gateway.getByText("Last known", { exact: true }).waitFor();
    // Whoever pressed Refresh hears the answer and keeps the button.
    await is(() => refresh.evaluate((node) => node === document.activeElement), true);
    await is(
      () => gateway.locator("jsy-metric").getByRole("status").textContent(),
      "Incoming traffic · Studio. 12.4 Mbit/s. Last known. The gateway did not answer.",
    );
    await gateway.getByLabel("The gateway").selectOption("new");
    await refresh.click();
    await gateway.getByText(/^18\.6 Mbit/).waitFor();
    await is(() => gateway.getByText("Last known", { exact: true }).count(), 0);
  },
  async "a reply for one gateway never shows under another"({ page, example }) {
    const gateway = example("gateway-monitor");
    await gateway.getByLabel("The gateway").selectOption("new");
    await gateway.getByRole("button", { name: /^Refresh/ }).click();
    await gateway.getByLabel("Gateway", { exact: true }).selectOption("Workshop");
    await gateway.getByText("This gateway has not sent a reading yet.").waitFor();
    await page.waitForTimeout(900);
    await gateway.getByText("No data").waitFor();
    await is(() => gateway.getByRole("button", { name: /^Refresh ·/ }).count(), 1);
  },
};
