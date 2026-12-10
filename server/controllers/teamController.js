
const Project = require("../models/Project");
const Task = require("../models/Task");

// ==============================
// GET TEAM DASHBOARD
// ==============================

const getTeamDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    // Fetch accessible projects only

    const projects = await Project.find({
      $or: [
        { owner: userId },
        { "members.user": userId },
      ],
    })
      .populate("owner", "name email")
      .populate("members.user", "name email");

    const projectIds = projects.map(
      (project) => project._id
    );

    // Fetch tasks from accessible projects

    const tasks = await Task.find({
      project: { $in: projectIds },
    });

    const teamMap = new Map();

    // Add unique team members

    const addMember = (user, project, role) => {
      if (!user || !user._id) return;

      const id = String(user._id);

      if (!teamMap.has(id)) {
        teamMap.set(id, {
          _id: id,
          name: user.name,
          email: user.email,
          projects: [],
          totalTasks: 0,
          todoTasks: 0,
          inProgressTasks: 0,
          completedTasks: 0,
          completionRate: 0,
        });
      }

      const member = teamMap.get(id);

      const alreadyAdded = member.projects.some(
        (item) =>
          String(item._id) === String(project._id)
      );

      if (!alreadyAdded) {
        member.projects.push({
          _id: project._id,
          name: project.name,
          role,
        });
      }
    };

    // Collect project owners and members

    for (const project of projects) {
      addMember(
        project.owner,
        project,
        "owner"
      );

      for (const member of project.members || []) {
        addMember(
          member.user,
          project,
          member.role || "member"
        );
      }
    }

    // Calculate individual task statistics

    for (const task of tasks) {
      if (!task.assignedTo) continue;

      const member = teamMap.get(
        String(task.assignedTo)
      );

      if (!member) continue;

      const belongsToProject = member.projects.some(
        (project) =>
          String(project._id) === String(task.project)
      );

      if (!belongsToProject) continue;

      member.totalTasks++;

      if (task.status === "todo") {
        member.todoTasks++;
      }

      if (task.status === "in-progress") {
        member.inProgressTasks++;
      }

      if (task.status === "completed") {
        member.completedTasks++;
      }
    }

    const team = Array.from(teamMap.values()).map(
      (member) => ({
        ...member,

        totalProjects: member.projects.length,

        completionRate:
          member.totalTasks > 0
            ? Math.round(
                (member.completedTasks /
                  member.totalTasks) *
                  100
              )
            : 0,
      })
    );

    team.sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );

    const stats = {
      totalMembers: team.length,

      totalProjects: projects.length,

      totalTasks: team.reduce(
        (sum, member) => sum + member.totalTasks,
        0
      ),

      completedTasks: team.reduce(
        (sum, member) => sum + member.completedTasks,
        0
      ),
    };

    return res.status(200).json({
      success: true,
      message: "Team dashboard fetched successfully",
      stats,
      team,
    });

  } catch (error) {
    console.error(
      "Team dashboard error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to fetch team dashboard",
    });
  }
};

module.exports = {
  getTeamDashboard,
};
