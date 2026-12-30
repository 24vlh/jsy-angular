export const checks = {
  async "the bell forgets its number and gets it back"({ example }) {
    const desk = example("desk-bell");
    await desk.getByRole("button", { name: "Notifications, 1 unread" }).click();
    await desk.getByRole("button", { name: "Mark all as read" }).click();
    await desk.getByRole("button", { name: "Notifications, none unread" }).waitFor();
    await desk.getByRole("button", { name: "Undo" }).click();
    await desk.getByRole("button", { name: "Notifications, 1 unread" }).waitFor();
  },
  async "the bell and the page show the same list"({ example }) {
    const watch = example("watch-inbox");
    await watch.getByRole("button", { name: "Let a new one arrive" }).click();
    await watch.getByRole("button", { name: "Notifications, 3 unread" }).waitFor();
    await watch.getByRole("button", { name: "Accept" }).click();
    await watch.getByText("You are on the list").filter({ visible: true }).waitFor();
    await watch.getByRole("button", { name: "Notifications, 2 unread" }).waitFor();
  },
};
