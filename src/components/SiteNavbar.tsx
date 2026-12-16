import Navbar from "@/components/Navbar/Navbar";
import {
  getPublicAchievements,
  getPublicPosts,
  getPublicSetting,
} from "@/lib/content";

export async function SiteNavbar() {
  const [setting, posts, achievements] = await Promise.all([
    getPublicSetting(),
    getPublicPosts(),
    getPublicAchievements(),
  ]);

  return (
    <Navbar
      showBlog={setting.showBlogNav && posts.length > 0}
      showProjects={setting.showProjectsNav}
      showAbout={setting.showAboutNav}
      showResume={setting.showResumeNav}
      showContact={setting.showContactNav}
      hasAchievements={achievements.length > 0}
      contactEmail={setting.contactEmail}
    />
  );
}
