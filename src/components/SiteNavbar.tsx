import Navbar from "@/components/Navbar/Navbar";
import { getPublicPosts, getPublicSetting } from "@/lib/content";

export async function SiteNavbar() {
  const [setting, posts] = await Promise.all([
    getPublicSetting(),
    getPublicPosts(),
  ]);

  return (
    <Navbar
      showBlog={setting.showBlogNav && posts.length > 0}
      showProjects={setting.showProjectsNav}
      showAbout={setting.showAboutNav}
      showResume={setting.showResumeNav}
      showContact={setting.showContactNav}
      contactEmail={setting.contactEmail}
    />
  );
}
