const discussionLink = document.querySelector("#discussion-link");
const discussionStatus = document.querySelector("#discussion-status");

if (FORUM_DISCUSSION_URL) {
  discussionLink.href = FORUM_DISCUSSION_URL;
} else {
  discussionLink.addEventListener("click", (event) => {
    event.preventDefault();
    discussionStatus.hidden = false;
  });
}


const warning = document.querySelector("#sound-warning");
document.querySelector("#start-game").addEventListener("click", () => warning.showModal());
warning.querySelector(".dialog-close").addEventListener("click", () => warning.close());
warning.querySelector("a").addEventListener("click", () => {
  MusicState.start();
  warning.close();
});
